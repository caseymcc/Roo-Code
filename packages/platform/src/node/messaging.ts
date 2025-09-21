import EventEmitter from "node:events"

import type { MessagingEnvelope, MessagingService } from "../services/messaging.js"
import type { Disposable } from "../types.js"

export class EventEmitterMessagingService implements MessagingService {
	#emitter = new EventEmitter({ captureRejections: true })

	async publish<TPayload>(channel: string, payload: TPayload): Promise<void> {
		const envelope: MessagingEnvelope<TPayload> = {
			channel,
			payload,
			timestamp: Date.now(),
		}
		this.#emitter.emit(channel, envelope)
	}

	subscribe<TPayload>(channel: string, handler: (message: MessagingEnvelope<TPayload>) => void): Disposable {
		this.#emitter.on(channel, handler as (message: MessagingEnvelope) => void)
		return {
			dispose: () => {
				this.#emitter.off(channel, handler as (message: MessagingEnvelope) => void)
			},
		}
	}
}
