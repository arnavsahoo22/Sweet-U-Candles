export const DEMO_ORDER_EVENT = "DEMO_ORDER";
export const DEMO_NOTICE_DELAY_MS = 2000;

export interface DemoOrderNotice {
  id: string;
  number: string;
  customerName: string;
  totalCents: number;
}
