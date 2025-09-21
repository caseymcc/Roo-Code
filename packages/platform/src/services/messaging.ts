import type { Disposable } from "../types.js"

export interface MessagingEnvelope<TPayload = unknown> {
	channel: string
	timestamp: number
	payload: TPayload
}

export interface MessagingService {
	publish<TPayload>(channel: string, payload: TPayload): Promise<void> | void
	subscribe<TPayload>(channel: string, handler: (message: MessagingEnvelope<TPayload>) => void): Disposable
}
