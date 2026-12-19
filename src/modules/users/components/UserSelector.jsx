import AsyncAutocomplete from "../../../shared/components/AsyncAutocomplete";

export const USER_SEARCH_MINIMUM_CHARACTERS = 3;

export function isUserSearchTermValid(searchTerm) {
  return (
    typeof searchTerm === "string" &&
    searchTerm.trim().length >= USER_SEARCH_MINIMUM_CHARACTERS
  );
}

export function findUserByEmail(users, email) {
  const normalizedEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalizedEmail || !Array.isArray(users)) return null;
  return (
    users.find(
      (user) =>
        typeof user?.email === "string" &&
        user.email.trim().toLowerCase() === normalizedEmail,
    ) ?? null
  );
}

export function userOptionLabel(user) {
  const email =
    typeof user.email === "string" && user.email.trim()
      ? user.email.trim()
      : "";
  const fullName = [user.fullName, user.full_name].find(
    (value) => typeof value === "string" && value.trim(),
  );
  const parts = [email, fullName?.trim()].filter(Boolean);
  return parts.join(" — ") || String(user.id ?? "");
}

export default function UserSelector({
  id,
  users,
  selectedUserId,
  onChange,
  disabled = false,
  search,
}) {
  if (search) {
    return (
      <div className="access-toolbar__field access-toolbar__field--search access-toolbar__field--autocomplete">
        <AsyncAutocomplete
          id={id}
          inputRef={search.inputRef}
          controlClassName={search.controlClassName}
          value={search.value}
          options={users}
          onInputChange={search.onChange}
          onSelect={search.onSelect}
          getOptionValue={(user) => user.id}
          getOptionLabel={userOptionLabel}
          ariaLabel="Buscar y seleccionar usuario"
          placeholder="Escribe al menos 3 caracteres"
          disabled={search.disabled ?? disabled}
          loading={search.loading}
          error={search.error}
          onRetry={search.onRetry}
          minimumCharacters={
            search.minimumCharacters ?? USER_SEARCH_MINIMUM_CHARACTERS
          }
          hasSelection={search.hasSelection}
          searchCompleted={search.completed}
        />
      </div>
    );
  }

  return (
    <div className="access-toolbar__field access-toolbar__field--user">
      <label htmlFor={id}>Usuario</label>
      <select
        id={id}
        value={selectedUserId}
        onChange={onChange}
        disabled={disabled}
      >
        <option value="">Selecciona un usuario</option>
        {users.map((user, index) => (
          <option
            key={user.id ?? user.email ?? `user-${index}`}
            value={user.id ?? ""}
          >
            {user.fullName ?? user.full_name ?? user.email ?? user.id}
          </option>
        ))}
      </select>
    </div>
  );
}
