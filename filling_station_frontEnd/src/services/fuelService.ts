import type { FuelOption } from "../pages/addStationMap";
import api from "./Api";

export const UpdateFuelDetails = async (
  stationId: string,
  fuelDetail: FuelOption[],
): Promise<{ station: any; autoEntries: string[] }> => {
  try {
    const response = await api.patch(`/updateFuelDetails/${stationId}`, {
      fuels: fuelDetail,
    });
    return {
      station: response.data?.station,
      autoEntries: response.data?.autoEntries || [],
    };
  } catch (error: any) {
    throw error.message || error;
  }
};
