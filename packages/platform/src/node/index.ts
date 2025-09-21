import { createPlatformServiceRegistry, type PlatformServices } from "../index.js"

import { FilesystemWorkspaceService, type NodeWorkspaceOptions } from "./workspace.js"
import { InMemoryPersistenceService } from "./persistence.js"
import { EventEmitterMessagingService } from "./messaging.js"
import { LineDiffService } from "./diff.js"
import { NodeTerminalService } from "./terminal.js"

export type CreateNodePlatformOptions = NodeWorkspaceOptions

export const createNodePlatformServices = (options: CreateNodePlatformOptions = {}): PlatformServices => {
	const registry = createPlatformServiceRegistry()
	registry.register("workspace", new FilesystemWorkspaceService(options))
	registry.register("persistence", new InMemoryPersistenceService())
	registry.register("messaging", new EventEmitterMessagingService())
	registry.register("diffs", new LineDiffService())
	registry.register("terminals", new NodeTerminalService())
	return registry.snapshot()
}

export { FilesystemWorkspaceService } from "./workspace.js"
export { InMemoryPersistenceService } from "./persistence.js"
export { EventEmitterMessagingService } from "./messaging.js"
export { LineDiffService } from "./diff.js"
export { NodeTerminalService } from "./terminal.js"
