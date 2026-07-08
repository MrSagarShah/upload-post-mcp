import { McpAgent } from "agents/mcp";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTools } from "./tools";

export type Props = {
  apiKey: string;
  email: string;
};

export class UploadPostMCP extends McpAgent<Env, unknown, Props> {
  server = new McpServer({
    name: "upload-post",
    version: "0.2.0",
  });

  async init() {
    registerTools(this.server, () => {
      const key = this.props?.apiKey;
      if (!key) throw new Error("Not authenticated — reconnect the Upload-Post connector.");
      return key;
    });
  }
}
