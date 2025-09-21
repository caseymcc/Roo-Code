import { randomUUID } from "node:crypto"

import type { DiffArtifact, DiffLine, DiffRequest } from "../services/diff.js"

const NEWLINE_REGEX = /\r?\n/

type Matrix = number[][]

const buildLcsMatrix = (left: string[], right: string[]): Matrix => {
	const matrix: Matrix = Array.from({ length: left.length + 1 }, () => Array(right.length + 1).fill(0))
	for (let i = 1; i <= left.length; i += 1) {
		const currentRow = matrix[i]!
		const previousRow = matrix[i - 1]!
		for (let j = 1; j <= right.length; j += 1) {
			if (left[i - 1] === right[j - 1]) {
				currentRow[j] = previousRow[j - 1]! + 1
			} else {
				currentRow[j] = Math.max(previousRow[j]!, currentRow[j - 1]!)
			}
		}
	}
	return matrix
}

const backtrackDiff = (left: string[], right: string[], matrix: Matrix): DiffLine[] => {
	const lines: DiffLine[] = []
	let i = left.length
	let j = right.length

	while (i > 0 && j > 0) {
		if (left[i - 1] === right[j - 1]) {
			lines.push({ type: "equal", value: left[i - 1]! })
			i -= 1
			j -= 1
		} else if (matrix[i - 1]![j]! >= matrix[i]![j - 1]!) {
			lines.push({ type: "remove", value: left[i - 1]! })
			i -= 1
		} else {
			lines.push({ type: "add", value: right[j - 1]! })
			j -= 1
		}
	}

	while (i > 0) {
		lines.push({ type: "remove", value: left[i - 1]! })
		i -= 1
	}
	while (j > 0) {
		lines.push({ type: "add", value: right[j - 1]! })
		j -= 1
	}

	return lines.reverse()
}

export class LineDiffService {
	async generateDiff(request: DiffRequest): Promise<DiffArtifact> {
		const { original, updated } = request
		const originalLines = original.split(NEWLINE_REGEX)
		const updatedLines = updated.split(NEWLINE_REGEX)

		const matrix = buildLcsMatrix(originalLines, updatedLines)
		const lines = backtrackDiff(originalLines, updatedLines, matrix)
		const identical = lines.every((line) => line.type === "equal")

		return {
			id: request.id ?? randomUUID(),
			path: request.path,
			identical,
			lines,
		}
	}
}
