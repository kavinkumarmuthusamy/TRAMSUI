import api from './api';
import {
  AiActionProposalDto,
  AiAssetEnrichRequestDto,
  AiAssetEnrichResponseDto,
  AiAuditLogDto,
  AiChatResponseDto,
  AiConfirmActionResponseDto,
  AiConversationDto,
  AiExcelAnalyzeResponseDto,
  AiFeedbackDto,
  AiImplementBatchItemRequestDto,
  AiKeepAliveStatusDto,
  AiMessageDto,
  AiMeterAnalyzeResponseDto,
  AiOpenDataLookupRequestDto,
  AiOpenDataLookupResponseDto,
  AiOpenDataSourceItemDto,
  AiProviderInfoDto,
  AiTrainingExampleCreateDto,
  AiUsageReportDto,
  ApiResponse,
} from '../types';

export const aiService = {
  async getProviders(): Promise<AiProviderInfoDto[]> {
    const res = await api.get<ApiResponse<AiProviderInfoDto[]>>('/ai/providers', { timeout: 95000 });
    return res.data.data || [];
  },

  async listConversations(): Promise<AiConversationDto[]> {
    const res = await api.get<ApiResponse<AiConversationDto[]>>('/ai/conversations');
    return res.data.data || [];
  },

  async getMessages(conversationId: number): Promise<AiMessageDto[]> {
    const res = await api.get<ApiResponse<AiMessageDto[]>>(`/ai/conversations/${conversationId}/messages`);
    return res.data.data || [];
  },

  async deleteConversation(conversationId: number): Promise<void> {
    await api.delete(`/ai/conversations/${conversationId}`);
  },

  async chat(payload: {
    conversationId?: number | null;
    message: string;
    language: string;
    preferredProvider?: string;
    mediaAssetId?: number | null;
    useRag?: boolean;
    allowFailover?: boolean;
  }): Promise<ApiResponse<AiChatResponseDto>> {
    const res = await api.post<ApiResponse<AiChatResponseDto>>('/ai/chat', payload, { timeout: 95000 });
    return res.data;
  },

  async confirmAction(proposalId: number, confirmationToken: string): Promise<ApiResponse<AiConfirmActionResponseDto>> {
    const res = await api.post<ApiResponse<AiConfirmActionResponseDto>>(`/ai/actions/${proposalId}/confirm`, {
      confirmationToken,
    });
    return res.data;
  },

  async cancelAction(proposalId: number): Promise<void> {
    await api.post(`/ai/actions/${proposalId}/cancel`);
  },

  async reviseAction(
    proposalId: number,
    updatedArguments: Record<string, string | null>
  ): Promise<ApiResponse<AiActionProposalDto>> {
    const res = await api.post<ApiResponse<AiActionProposalDto>>(`/ai/actions/${proposalId}/revise`, {
      updatedArguments,
    });
    return res.data;
  },

  async analyzeMeterPhoto(params: {
    file?: File;
    files?: File[];
    expectedKind?: string;
    vehicleHint?: string;
    preferredProvider?: string;
    language?: string;
    conversationId?: number | null;
    generateStudioImage?: boolean;
  }): Promise<AiMeterAnalyzeResponseDto> {
    const form = new FormData();
    const uploadFiles = (params.files && params.files.length > 0
      ? params.files
      : params.file
        ? [params.file]
        : []
    ).slice(0, 3);
    if (uploadFiles.length === 1) {
      form.append('file', uploadFiles[0]);
    } else {
      uploadFiles.forEach((f) => form.append('files', f));
    }
    form.append('expectedKind', params.expectedKind || 'auto');
    if (params.vehicleHint) form.append('vehicleHint', params.vehicleHint);
    if (params.preferredProvider) form.append('preferredProvider', params.preferredProvider);
    if (params.language) form.append('language', params.language);
    if (params.conversationId) form.append('conversationId', String(params.conversationId));
    if (params.generateStudioImage !== undefined) {
      form.append('generateStudioImage', String(params.generateStudioImage));
    }

    const res = await api.post<ApiResponse<AiMeterAnalyzeResponseDto>>('/ai/meter-readings/analyze', form, {
      timeout: 120000,
    });
    return res.data.data;
  },

  async prepareMeterSave(payload: {
    conversationId?: number | null;
    mediaAssetId?: number | null;
    selectedMediaAssetId?: number | null;
    imageSelectionMode?: 'catalog' | 'original' | string | null;
    imageUrl?: string | null;
    targetAction:
      | 'update_vehicle_meter_reading'
      | 'create_maintenance_reading'
      | 'create_expense'
      | 'create_user'
      | 'create_vehicle'
      | 'create_implement'
      | 'create_implements_batch';
    vehicleNumber?: string | null;
    vehicleCategoryName?: string | null;
    vehicleTypeName?: string | null;
    brandName?: string | null;
    modelName?: string | null;
    fuelName?: string | null;
    topSpeed?: number | null;
    manufacturingYear?: number | null;
    supportsImplements?: boolean | null;
    ownershipType?: string | null;
    vehicleStatus?: string | null;
    implementCategory?: string | null;
    implementName?: string | null;
    compatibleVehicleType?: string | null;
    count?: number | null;
    batchImplements?: AiImplementBatchItemRequestDto[];
    vehicleId?: number;
    readingValue?: number;
    maintenanceTypeId?: number | null;
    serviceDate?: string;
    nextServiceReading?: number | null;
    title?: string;
    categoryName?: string;
    amount?: number;
    expenseDate?: string;
    paymentMode?: string;
    vendorName?: string;
    billNumber?: string;
    driverName?: string;
    phoneNo?: string;
    licenseNo?: string;
    licenseExpiryDate?: string;
    notes?: string;
  }): Promise<AiActionProposalDto> {
    const res = await api.post<ApiResponse<AiActionProposalDto>>('/ai/meter-readings/prepare-save', payload);
    return res.data.data;
  },

  async submitFeedback(payload: {
    conversationId?: number | null;
    messageId?: number | null;
    rating: number;
    userPrompt: string;
    assistantResponse: string;
    correctedGuidance?: string;
    saveAsLocalSkill?: boolean;
  }): Promise<ApiResponse<AiFeedbackDto>> {
    const res = await api.post<ApiResponse<AiFeedbackDto>>('/ai/feedback', payload);
    return res.data;
  },

  async listFeedback(): Promise<AiFeedbackDto[]> {
    const res = await api.get<ApiResponse<AiFeedbackDto[]>>('/ai/feedback');
    return res.data.data || [];
  },

  async reviewFeedback(feedbackId: number, approve: boolean): Promise<AiFeedbackDto> {
    const res = await api.patch<ApiResponse<AiFeedbackDto>>(`/ai/feedback/${feedbackId}/review?approve=${approve}`);
    return res.data.data;
  },

  async getUsage(days = 30): Promise<AiUsageReportDto> {
    const res = await api.get<ApiResponse<AiUsageReportDto>>(`/ai/usage?days=${days}`);
    return res.data.data;
  },

  async getAudits(): Promise<AiAuditLogDto[]> {
    const res = await api.get<ApiResponse<AiAuditLogDto[]>>('/ai/audits');
    return res.data.data || [];
  },

  async getHealthStatus(): Promise<AiKeepAliveStatusDto> {
    const res = await api.get<ApiResponse<AiKeepAliveStatusDto>>('/ai/health-status');
    return res.data.data;
  },

  async wakeUp(probeProvider = false): Promise<ApiResponse<AiKeepAliveStatusDto>> {
    const res = await api.post<ApiResponse<AiKeepAliveStatusDto>>(
      `/ai/wakeup?probeProvider=${probeProvider}`,
      undefined,
      { timeout: 95000 }
    );
    return res.data;
  },

  async enrichAssetSpecs(payload: AiAssetEnrichRequestDto): Promise<AiAssetEnrichResponseDto> {
    const res = await api.post<ApiResponse<AiAssetEnrichResponseDto>>('/ai/assets/enrich', payload, {
      timeout: 95000,
    });
    return res.data.data;
  },

  async createTrainingExample(payload: AiTrainingExampleCreateDto): Promise<AiFeedbackDto> {
    const res = await api.post<ApiResponse<AiFeedbackDto>>('/ai/training-examples', payload);
    return res.data.data;
  },

  async getOpenDataCatalog(): Promise<AiOpenDataSourceItemDto[]> {
    const res = await api.get<ApiResponse<AiOpenDataSourceItemDto[]>>('/ai/open-data/catalog');
    return res.data.data || [];
  },

  async lookupOpenData(payload: AiOpenDataLookupRequestDto): Promise<AiOpenDataLookupResponseDto> {
    const res = await api.post<ApiResponse<AiOpenDataLookupResponseDto>>('/ai/open-data/lookup', payload);
    return res.data.data;
  },

  async analyzeExcel(params: {
    file?: File | null;
    rawText?: string;
    fileName?: string;
    sheetName?: string;
    targetModule?: string;
    columnMapping?: Record<string, string>;
  }): Promise<AiExcelAnalyzeResponseDto> {
    const form = new FormData();
    if (params.file) form.append('file', params.file);
    if (params.rawText) form.append('rawText', params.rawText);
    if (params.fileName) form.append('fileName', params.fileName);
    if (params.sheetName) form.append('sheetName', params.sheetName);
    if (params.targetModule) form.append('targetModule', params.targetModule);
    if (params.columnMapping && Object.keys(params.columnMapping).length > 0) {
      form.append('columnMappingJson', JSON.stringify(params.columnMapping));
    }
    const res = await api.post<ApiResponse<AiExcelAnalyzeResponseDto>>('/ai/excel/analyze', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 95000,
    });
    return res.data.data;
  },

  async prepareExcelImport(payload: {
    conversationId?: number | null;
    fileName: string;
    sheetName?: string;
    targetModule: string;
    rows: Record<string, unknown>[];
  }): Promise<AiActionProposalDto> {
    const res = await api.post<ApiResponse<AiActionProposalDto>>('/ai/excel/prepare-import', payload, {
      timeout: 95000,
    });
    return res.data.data;
  },
};
