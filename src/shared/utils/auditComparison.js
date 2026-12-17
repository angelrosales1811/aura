const MISSING = Symbol("missing");

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function equal(left, right, depth = 0) {
  if (Object.is(left, right)) return true;
  if (depth > 100)
    throw new Error("La comparación excede la profundidad permitida.");
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length &&
      left.every((value, index) => equal(value, right[index], depth + 1))
    );
  }
  if (!isObject(left) || !isObject(right)) return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) =>
        Object.hasOwn(right, key) && equal(left[key], right[key], depth + 1),
    )
  );
}

export function compareArraysByKey(
  oldArray,
  newArray,
  keySelector,
  options = {},
) {
  const issues = [];
  const missingKeys = { Anterior: false, Posterior: false };
  function index(array, side) {
    const groups = new Map();
    array.forEach((value) => {
      const key = keySelector(value);
      if (key === null || key === undefined || key === "") {
        missingKeys[side] = true;
        issues.push(`${side}: elemento sin identificador confiable.`);
        return;
      }
      const normalized = String(key);
      const group = groups.get(normalized) ?? [];
      group.push(value);
      groups.set(normalized, group);
    });
    for (const [key, values] of groups) {
      if (values.length > 1)
        issues.push(`${side}: identificador duplicado ${key}.`);
    }
    return groups;
  }
  const left = index(oldArray, "Anterior");
  const right = index(newArray, "Posterior");
  const entries = [];
  for (const key of new Set([...left.keys(), ...right.keys()])) {
    const a = left.get(key);
    const b = right.get(key);
    if ((a?.length ?? 0) > 1 || (b?.length ?? 0) > 1) continue;
    if ((!a && missingKeys.Anterior) || (!b && missingKeys.Posterior)) continue;
    const changes = compareObjects(a?.[0], b?.[0], {
      ...options,
      oldMissing: !a,
      newMissing: !b,
      path: `${options.path ?? "$"}[${JSON.stringify(key)}]`,
    });
    entries.push({
      key,
      oldValue: a?.[0],
      newValue: b?.[0],
      changes: changes.differences,
    });
    issues.push(...changes.issues);
  }
  return { entries, issues };
}

export function compareObjects(oldValue, newValue, options = {}) {
  const differences = [];
  const issues = [];
  const metadataFields = new Set(options.metadataFields ?? []);

  function walk(left, right, path, field, depth) {
    if (depth > 100)
      throw new Error("La comparación excede la profundidad permitida.");
    const metadata = metadataFields.has(field);
    if (left === MISSING || right === MISSING) {
      differences.push({
        path,
        field,
        metadata,
        type: left === MISSING ? "ADDED" : "REMOVED",
        oldPresent: left !== MISSING,
        newPresent: right !== MISSING,
        oldValue: left === MISSING ? undefined : left,
        newValue: right === MISSING ? undefined : right,
      });
      return;
    }
    if (isObject(left) && isObject(right)) {
      const keys = [
        ...new Set([...Object.keys(left), ...Object.keys(right)]),
      ].sort();
      if (!keys.length) {
        differences.push({
          path,
          field,
          metadata,
          type: "UNCHANGED",
          oldPresent: true,
          newPresent: true,
          oldValue: left,
          newValue: right,
        });
      }
      keys.forEach((key) =>
        walk(
          Object.hasOwn(left, key) ? left[key] : MISSING,
          Object.hasOwn(right, key) ? right[key] : MISSING,
          path === "$" ? key : `${path}.${key}`,
          key,
          depth + 1,
        ),
      );
      return;
    }
    if (Array.isArray(left) && Array.isArray(right) && options.keySelector) {
      const result = compareArraysByKey(left, right, options.keySelector, {
        ...options,
        keySelector: undefined,
        path,
      });
      issues.push(...result.issues);
      result.entries.forEach((entry) => differences.push(...entry.changes));
      if (!left.length && !right.length) {
        differences.push({
          path,
          field,
          metadata,
          type: "UNCHANGED",
          oldPresent: true,
          newPresent: true,
          oldValue: left,
          newValue: right,
        });
      }
      return;
    }
    differences.push({
      path,
      field,
      metadata,
      type: equal(left, right) ? "UNCHANGED" : "MODIFIED",
      oldPresent: true,
      newPresent: true,
      oldValue: left,
      newValue: right,
    });
  }

  walk(
    options.oldMissing ? MISSING : oldValue,
    options.newMissing ? MISSING : newValue,
    options.path ?? "$",
    "",
    0,
  );
  return { differences, issues };
}
