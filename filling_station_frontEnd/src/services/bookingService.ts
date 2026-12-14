import api from "./Api";

export interface BookingPayHerePayment {
  merchant_id: string;
  return_url: string;
  cancel_url: string;
  notify_url: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  order_id: string;
  items: string;
  currency: string;
  amount: string;
  hash: string;
}

export interface BookingRecord {
  _id: string;
  driver: { _id: string; firstName: string; userName: string; email: string; contact: string };
  station: { _id: string; stationName: string; stationAddress: string; stationContact: string };
  fuelType: string;
  amountPaid: number;
  litresBooked: number;
  pricePerLitre: number;
  status: "PENDING_PAYMENT" | "PAID" | "FULFILLED" | "CANCELLED";
  qrToken: string;
  orderId: string;
  paymentId?: string;
  fulfilledAt?: string;
  createdAt: string;
}

/** Driver: initiate a fuel booking, get PayHere params back */
export const initiateBooking = async (data: {
  stationId: string;
  fuelType: string;
  amountPaid: number;
}) => {
  const response = await api.post("/booking/create", data);
  return response.data as {
    success: boolean;
    booking: BookingRecord;
    station: { _id: string; stationName: string; stationAddress: string };
    pricePerLitre: number;
    litresBooked: number;
    orderId: string;
    paymentUrl: string;
    payment: BookingPayHerePayment;
  };
};

/** Driver: confirm payment from redirect */
export const confirmBookingPayment = async (orderId: string, paymentId?: string) => {
  const response = await api.post("/booking/confirm-payment", { orderId, paymentId });
  return response.data as { success: boolean; booking: BookingRecord };
};

/** Driver: get own bookings */
export const getMyBookings = async () => {
  const response = await api.get("/booking/my-bookings");
  return response.data as { success: boolean; bookings: BookingRecord[] };
};

/** Driver: cancel a booking */
export const cancelBooking = async (bookingId: string) => {
  const response = await api.delete(`/booking/${bookingId}/cancel`);
  return response.data;
};

/** Station Owner: get bookings for their stations */
export const getStationBookings = async () => {
  const response = await api.get("/booking/station-bookings");
  return response.data as {
    success: boolean;
    bookings: BookingRecord[];
    stations: { _id: string; stationName: string }[];
  };
};

/** Station Owner: scan QR and fulfil booking */
export const fulfillBookingByQR = async (qrToken: string) => {
  const response = await api.post("/booking/fulfill", { qrToken });
  return response.data as { success: boolean; message: string; booking: BookingRecord };
};

/** Get single booking by id */
export const getBookingById = async (id: string) => {
  const response = await api.get(`/booking/${id}`);
  return response.data as { success: boolean; booking: BookingRecord };
};
