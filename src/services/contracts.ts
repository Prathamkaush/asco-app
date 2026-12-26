import { Command } from '../domain/engine';
import { Database, Employee } from '../domain/models';
export interface SiteService {
  getUser(): Employee | undefined;
  getDatabase(): Database;
  login(mobile: string, password: string): Promise<void>;
  logout(): Promise<void>;
  dispatch(command: Command): Promise<void>;
  sync(): Promise<number>;
}
