export const WARNING_LABEL: Record<string, string> = {
  device_conflict: "다른 사람 기기 사용",
  device_changed: "기기 변경",
  identity_fail: "본인확인 실패",
  admin_reset: "담당자 기록 취소",
};

export const VERDICT_LABEL = { pass: "수료", fail: "미수료", ongoing: "진행 중" } as const;
export type Verdict = keyof typeof VERDICT_LABEL;
