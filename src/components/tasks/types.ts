export interface TaskCategory {
  id: string;
  name: string;
  icon: string | null;
  color: string;
  sort_order: number;
  system_slug?: string | null;
}

export interface BoardToggles {
  hideDone: boolean;
  compact: boolean;
  myOnly: boolean;
  overdueOnly: boolean;
}
