export interface Disposable {
	dispose(): void | Promise<void>
}

export type MaybePromise<T> = T | Promise<T>
