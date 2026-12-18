import { useEffect, useRef, useState } from "react";
import { usersService } from "../../administration/services/catalogServices";
import { useAuthStore } from "../../../services/auth/authStore";

export default function useUserSelection({ initialUserId = "" } = {}) {
  const profileId = useAuthStore((state) => state.user?.id);
  const profileIdRef = useRef(profileId);
  profileIdRef.current = profileId;
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [usersError, setUsersError] = useState(null);
  const [reloadId, setReloadId] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadingUsers(true);
    setUsersError(null);
    usersService
      .getAll()
      .then((records) => {
        if (!active) return;
        setUsers(records);
        const preferred =
          records.find((user) => String(user.id) === String(initialUserId))?.id ??
          records.find(
            (user) => String(user.id) === String(profileIdRef.current),
          )?.id ??
          records.find((user) => user.active !== false)?.id ??
          records[0]?.id ??
          "";
        setSelectedUserId(preferred ? String(preferred) : "");
      })
      .catch((error) => {
        if (active) setUsersError(error);
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });
    return () => {
      active = false;
    };
  }, [reloadId, initialUserId]);

  const reloadUsers = () => setReloadId((current) => current + 1);

  return {
    users,
    selectedUserId,
    setSelectedUserId,
    loadingUsers,
    usersError,
    reloadUsers,
  };
}
