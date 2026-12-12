import { ENV } from "../../config/env";
import { trackedRequest } from "../http/requestTracker";

const API_URL = ENV.API_URL;

export async function getMyMenu(token) {
  return trackedRequest(async () => {
    const response = await fetch(`${API_URL}/navigation/my-menu`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Error obteniendo menú");
    }

    return response.json();
  });
}
