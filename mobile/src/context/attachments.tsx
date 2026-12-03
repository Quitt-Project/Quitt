import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export const MAX_ATTACHMENTS = 10;

export type Attachment = { uri: string; pdfName: string | null };

type AttachmentsContextValue = {
  attachments: Attachment[];
  addAttachment: (attachment: Attachment) => void;
  removeAttachment: (uri: string) => void;
  clearAttachments: () => void;
};

const AttachmentsContext = createContext<AttachmentsContextValue | null>(null);

export function AttachmentsProvider({ children }: { children: ReactNode }) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  const addAttachment = useCallback((attachment: Attachment) => {
    setAttachments((current) =>
      current.length >= MAX_ATTACHMENTS || current.some((item) => item.uri === attachment.uri)
        ? current
        : [...current, attachment],
    );
  }, []);

  const removeAttachment = useCallback((uri: string) => {
    setAttachments((current) => current.filter((item) => item.uri !== uri));
  }, []);

  const clearAttachments = useCallback(() => setAttachments([]), []);

  const value = useMemo(
    () => ({ attachments, addAttachment, removeAttachment, clearAttachments }),
    [attachments, addAttachment, removeAttachment, clearAttachments],
  );

  return <AttachmentsContext.Provider value={value}>{children}</AttachmentsContext.Provider>;
}

export function useAttachments() {
  const context = useContext(AttachmentsContext);
  if (!context) {
    throw new Error('useAttachments must be used inside AttachmentsProvider');
  }
  return context;
}
