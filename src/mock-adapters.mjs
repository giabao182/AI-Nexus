// Pure deterministic fixtures. No network, child process, credential or provider SDK.
export const PROVIDERS=Object.freeze(['openai','google']);
export function mockReply({provider,ownHistory,transfer}){
  const context=transfer.length
    ? 'Đã nhận '+transfer.length+' tin nhắn giả lập được duyệt từ '+(provider==='google'?'GPT / Codex':'Gemini / AGY')+'.\n\n'
    : '';
  const continuity=ownHistory.length?'Tiếp tục thread mô phỏng hiện tại ('+ownHistory.length+' tin nhắn trước).\n\n':'';
  const answer=provider==='openai'
    ? '**Kế hoạch thực thi mẫu**\n\n1. Xác định phạm vi, ràng buộc và tiêu chí hoàn thành.\n2. Chia việc thành các bước có thể kiểm thử.\n3. Tạo checklist và bàn giao để review.\n\n**Bước tiếp theo:** xác nhận kế hoạch.'
    : '**Review mô phỏng**\n\n1. Kiểm tra phạm vi và tiêu chí nghiệm thu.\n2. Bổ sung kiểm thử biên và phân quyền.\n3. Đối chiếu checklist trước khi triển khai.\n\n**Kết luận:** cần kiểm chứng khi được phép chạy thật.';
  return context+continuity+answer;
}
