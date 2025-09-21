import process from "node:process"

import { StandaloneServer } from "./server.js"

export const bootStandaloneServer = async (): Promise<void> => {
	const server = await StandaloneServer.create()
	const port = Number.parseInt(process.env.PORT ?? "3333", 10)
	const host = process.env.HOST ?? "127.0.0.1"
	const address = await server.start(port, host)
	console.log(`Standalone server listening on ${address}`)
}

const isCliEntry = (): boolean => {
	if (!process.argv[1]) {
		return false
	}
	const expected = new URL(process.argv[1], "file://").href
	return import.meta.url === expected
}

if (isCliEntry()) {
	bootStandaloneServer().catch((error) => {
		console.error(error)
		process.exitCode = 1
	})
}
