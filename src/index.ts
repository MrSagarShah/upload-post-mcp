#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerPublishTools } from "./tools/publish.js";
import { registerScheduleTools } from "./tools/schedule.js";
import { registerInsightTools } from "./tools/insights.js";
import { registerEngageTools } from "./tools/engage.js";
import { registerAccountTools } from "./tools/account.js";

const server = new McpServer({
  name: "upload-post",
  version: "0.1.0",
});

registerPublishTools(server);
registerScheduleTools(server);
registerInsightTools(server);
registerEngageTools(server);
registerAccountTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
