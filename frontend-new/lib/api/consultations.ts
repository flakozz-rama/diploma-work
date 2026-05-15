import { apiClient } from './client';
import type {
  BookConsultationSlotRequest,
  ConsultationActivityResponse,
  ConsultationMessageResponse,
  ConsultationResponse,
  ConsultationSlotResponse,
  CreateConsultationSlotRequest,
  CreateConsultationMessageRequest,
  CreateConsultationRequest,
  UpdateConsultationRequest,
} from '@/types/api';

export const consultationsApi = {
  getAll: async (): Promise<ConsultationResponse[]> => {
    const response = await apiClient.get('/api/consultations');
    return response.data;
  },

  create: async (data: CreateConsultationRequest): Promise<ConsultationResponse> => {
    const response = await apiClient.post('/api/consultations', data);
    return response.data;
  },

  update: async (id: string, data: UpdateConsultationRequest): Promise<ConsultationResponse> => {
    const response = await apiClient.patch(`/api/consultations/${id}`, data);
    return response.data;
  },

  getMessages: async (id: string): Promise<ConsultationMessageResponse[]> => {
    const response = await apiClient.get(`/api/consultations/${id}/messages`);
    return response.data;
  },

  sendMessage: async (id: string, data: CreateConsultationMessageRequest): Promise<ConsultationMessageResponse> => {
    const response = await apiClient.post(`/api/consultations/${id}/messages`, data);
    return response.data;
  },

  getActivity: async (id: string): Promise<ConsultationActivityResponse[]> => {
    const response = await apiClient.get(`/api/consultations/${id}/activity`);
    return response.data;
  },

  getSlots: async (params?: { coachType?: string; from?: string; to?: string }): Promise<ConsultationSlotResponse[]> => {
    const response = await apiClient.get('/api/consultations/slots', {
      params: params && (params.coachType || params.from || params.to) ? params : undefined,
    });
    return response.data;
  },

  createSlot: async (data: CreateConsultationSlotRequest): Promise<ConsultationSlotResponse> => {
    const response = await apiClient.post('/api/consultations/slots', data);
    return response.data;
  },

  bookSlot: async (id: string, data: BookConsultationSlotRequest): Promise<ConsultationResponse> => {
    const response = await apiClient.post(`/api/consultations/${id}/book-slot`, data);
    return response.data;
  },

  cancelBooking: async (id: string): Promise<ConsultationResponse> => {
    const response = await apiClient.post(`/api/consultations/${id}/cancel-booking`);
    return response.data;
  },
};
