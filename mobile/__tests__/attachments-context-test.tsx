import { act, renderHook } from '@testing-library/react-native';

import { AttachmentsProvider, MAX_ATTACHMENTS, useAttachments } from '@/context/attachments';

async function renderAttachments() {
  const { result } = await renderHook(() => useAttachments(), { wrapper: AttachmentsProvider });
  return result;
}

test('adds attachments in order', async () => {
  const result = await renderAttachments();

  await act(async () => {
    result.current.addAttachment({ uri: 'file:///a.jpg', pdfName: null });
    result.current.addAttachment({ uri: 'file:///b.pdf', pdfName: 'b.pdf' });
  });

  expect(result.current.attachments).toEqual([
    { uri: 'file:///a.jpg', pdfName: null },
    { uri: 'file:///b.pdf', pdfName: 'b.pdf' },
  ]);
});

test('does not add the same file twice', async () => {
  const result = await renderAttachments();

  await act(async () => {
    result.current.addAttachment({ uri: 'file:///a.jpg', pdfName: null });
    result.current.addAttachment({ uri: 'file:///a.jpg', pdfName: null });
  });

  expect(result.current.attachments).toHaveLength(1);
});

test(`never holds more than ${MAX_ATTACHMENTS} attachments`, async () => {
  const result = await renderAttachments();

  await act(async () => {
    for (let i = 0; i < MAX_ATTACHMENTS + 1; i++) {
      result.current.addAttachment({ uri: `file:///${i}.jpg`, pdfName: null });
    }
  });

  expect(result.current.attachments).toHaveLength(MAX_ATTACHMENTS);
  expect(result.current.attachments.at(-1)?.uri).toBe(`file:///${MAX_ATTACHMENTS - 1}.jpg`);
});

test('removes one attachment and can add it again', async () => {
  const result = await renderAttachments();

  await act(async () => {
    result.current.addAttachment({ uri: 'file:///a.jpg', pdfName: null });
    result.current.addAttachment({ uri: 'file:///b.jpg', pdfName: null });
  });
  await act(async () => {
    result.current.removeAttachment('file:///a.jpg');
  });

  expect(result.current.attachments).toEqual([{ uri: 'file:///b.jpg', pdfName: null }]);

  await act(async () => {
    result.current.addAttachment({ uri: 'file:///a.jpg', pdfName: null });
  });

  expect(result.current.attachments).toHaveLength(2);
});

test('clears all attachments', async () => {
  const result = await renderAttachments();

  await act(async () => {
    result.current.addAttachment({ uri: 'file:///a.jpg', pdfName: null });
  });
  await act(async () => {
    result.current.clearAttachments();
  });

  expect(result.current.attachments).toEqual([]);
});
