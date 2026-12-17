export default function UserSelector({
  id,
  users,
  selectedUserId,
  onChange,
  disabled = false,
}) {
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
