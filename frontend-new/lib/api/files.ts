import { apiClient } from './client';
import type { FileUploadResponse, ImageResizeRequest, PresignedUrlResponse } from '@/types/api';

export const filesApi = {
  upload: async (file: File, category = "misc"): Promise<FileUploadResponse> => {
    try {
      const presigned = await filesApi.createPresignedUpload(file.name, file.type || "application/octet-stream", category);
      const uploadResponse = await fetch(presigned.url, {
        method: "PUT",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
        },
        body: file,
      });
      if (!uploadResponse.ok) {
        throw new Error(`Presigned upload failed with ${uploadResponse.status}`);
      }
      return {
        key: presigned.key,
        url: presigned.publicUrl,
        contentType: file.type || "application/octet-stream",
        size: file.size,
      };
    } catch {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", category);
      const response = await apiClient.post('/api/files/upload', formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data;
    }
  },

  createPresignedUpload: async (filename: string, contentType: string, category = "misc"): Promise<PresignedUrlResponse> => {
    const response = await apiClient.post('/api/files/presign-upload', { filename, contentType, category });
    return response.data;
  },

  createPresignedDownload: async (key: string): Promise<PresignedUrlResponse> => {
    const response = await apiClient.get('/api/files/presign-download', { params: { key } });
    return response.data;
  },

  createImageVariant: async (data: ImageResizeRequest): Promise<FileUploadResponse> => {
    const response = await apiClient.post('/api/files/image/resize', data);
    return response.data;
  },
};
