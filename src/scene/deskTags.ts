/** DOM labels pinned to desk objects: the scene moves them, App renders them. */
export const TAGS = [{ id: 'notebook', label: 'Start battle' }, { id: 'box', label: 'Collection' }, { id: 'sharpener', label: 'Workshop' }, { id: 'card', label: 'Report card' }, { id: 'bell', label: 'Ring the bell' }]
export const tagEl: Record<string, HTMLButtonElement | null> = {}
export const tagPress: Record<string, () => void> = {}
export const tagHover: Record<string, (on: boolean) => void> = {}
