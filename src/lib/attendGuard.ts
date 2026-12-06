import "server-only";

/**
 * 2단계 임시 장치: QR 토큰 검증(3단계)이 붙기 전에는 출결 API를 인터넷에 열지 않는다.
 * - 내 컴퓨터(개발 모드)에서는 항상 열림
 * - 배포 환경(Vercel)에서는 ATTEND_TEST_MODE=1 로 일부러 켰을 때만 열림
 * 3단계에서 이 장치를 토큰 검증으로 대체한다.
 */
export function attendOpen() {
  return process.env.NODE_ENV !== "production" || process.env.ATTEND_TEST_MODE === "1";
}
