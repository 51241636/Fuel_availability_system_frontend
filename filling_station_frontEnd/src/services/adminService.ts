import api from "./Api";

export interface AdminUserData {
  _id: string;
  firstName: string;
  userName: string;
  email: string;
  contact: string;
  address: string;
  userRole: string;
  userStatus: string;
  paymentStatus: string;
  createdAt?: string;
}

export interface AdminStationData {
  _id: string;
  stationName: string;
  location: string;
  contactNumber: string;
  openHours?: string;
  userId?: any;
  fuelTypes?: any[];
}

export interface NewAdminPayload {
  firstName: string;
  userName: string;
  email: string;
  password: string;
  contact: string;
  address: string;
}

export const fetchAllUsers = async (): Promise<AdminUserData[]> => {
  const response = await api.get("/getAllUsers");
  return response.data?.json || [];
};

export const fetchAllStations = async (): Promise<AdminStationData[]> => {
  const response = await api.get("/getAllStations");
  return response.data?.allStations || [];
};

export const createSystemAdmin = async (adminData: NewAdminPayload) => {
  const response = await api.post("/createAdmin", adminData);
  return response.data;
};

export const toggleDeactivateUser = async (userId: string) => {
  const response = await api.delete(`/getUser/${userId}`);
  return response.data;
};

export const updateUserStatus = async (
  userId: string,
  status: "ACTIVE" | "INACTIVE" | "PENDING",
) => {
  const response = await api.patch(`/updateUserStatus/${userId}`, { status });
  return response.data;
};

export const approveStationOwner = async (userId: string) => {
  const response = await api.patch(`/approveUser/${userId}`);
  return response.data;
};
