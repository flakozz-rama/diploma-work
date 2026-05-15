import { apiClient } from "./client";

export type IceServer = {
  urls: string[];
  username: string;
  credential: string;
};

export type IceServerResponse = {
  iceServers: IceServer[];
};

export const rtcApi = {
  async getIceServers(consultationId: string): Promise<IceServerResponse> {
    const response = await apiClient.get<IceServerResponse>("/api/rtc/ice", {
      params: { consultationId },
    });
    return response.data;
  },
};

