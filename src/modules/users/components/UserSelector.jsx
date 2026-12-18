export default function UserSelector({
  id,
  users,
  selectedUserId,
  onChange,
  disabled = false,
  search,
}) {
  return (
    <>
      {search && (
        <div className="access-toolbar__field access-toolbar__field--search">
          <label htmlFor={`${id}-search`}>Buscar por nombre o correo</label>
          <div className="access-toolbar__search">
            <input
              id={`${id}-search`}
              type="search"
              value={search.value}
              onChange={(event) => search.onChange(event.target.value)}
              placeholder="Escribe al menos 2 caracteres"
              disabled={search.disabled}
            />
          </div>
        </div>
      )}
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
              {search && (user.fullName || user.full_name) && user.email
                ? ` — ${user.email}`
                : ""}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
