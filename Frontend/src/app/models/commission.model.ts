export interface Commission {
  id: string;
  client_name: string;
  studio_name?: string;
  client_email: string;
  client_phone: string;
  piece_type: string;
  metal?: string;
  ring_size?: string;
  center_stone?: string;
  deadline?: string;
  description: string;
  status: string;
  created_at: string;
}