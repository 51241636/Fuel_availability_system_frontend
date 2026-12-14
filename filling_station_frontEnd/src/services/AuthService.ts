import api from "./Api";

export const loginUser = async (data: {
  username: string;
  password: string;
  role?: string;
}) => {
  try {
    const response = await api.post("/loginUser", data);
    localStorage.setItem("accessToken", response.data.accessToken);
    return response;
  } catch (error: any) {
    throw error;
  }
};

export const getMyDetails = async () => {
  const response = await api.get("/getMyDetails");
  return response;
};
