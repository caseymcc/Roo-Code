export type DiffChangeType = "equal" | "add" | "remove"

export interface DiffLine {
	type: DiffChangeType
	value: string
}

export interface DiffArtifact {
	id: string
	path: string
	identical: boolean
	lines: DiffLine[]
}

export interface DiffRequest {
	path: string
	original: string
	updated: string
	id?: string
}

export interface DiffService {
	generateDiff(request: DiffRequest): Promise<DiffArtifact>
}
