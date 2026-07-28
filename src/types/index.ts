// User and Auth types
export interface User {
  id: string
  email: string
  name: string
  avatar_url?: string
}

export interface AuthResponse {
  token: string
  user: User
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  name: string
}

// Note types
export interface NoteFolder {
  id: string
  user_id: string
  parent_id: string | null
  name: string
  position: number
  is_important: boolean
  created_at: string
  updated_at: string
}

export interface Note {
  id: string
  user_id: string
  folder_id: string | null
  title: string
  description: string
  content: string
  position: number
  is_important: boolean
  created_at: string
  updated_at: string
}

export interface NoteAttachment {
  id: string
  note_id: string
  filename: string
  original_filename: string
  mime_type: string
  size: number
  created_at: string
}

export interface NoteWithAttachments extends Note {
  attachments: NoteAttachment[]
}

export interface NotesTree {
  folders: NoteFolder[]
  notes: Note[]
}

// Drawing types (stroke schema v1 — shared with Notes web)
export type StrokeKind = 'pen' | 'highlighter' | 'eraser' | 'line' | 'arrow' | 'rect' | 'ellipse'
export type DrawingTool = StrokeKind | 'select' | 'pan'
export type StrokePoint = [number, number, number?]

export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

export interface DrawingStroke {
  id: string
  tool: StrokeKind
  color: string
  width: number
  points: StrokePoint[]
}

export interface StrokeData {
  version: 1
  width: number
  height: number
  background: string
  strokes: DrawingStroke[]
  infinite?: boolean
}

export interface DrawingFolder {
  id: string
  user_id: string
  parent_id: string | null
  name: string
  position: number
  is_important: boolean
  is_urgent?: boolean
  created_at: string
  updated_at: string
}

export type DrawingOrientation = 'portrait' | 'landscape'

export interface Drawing {
  id: string
  user_id: string
  folder_id: string | null
  title: string
  description: string | null
  stroke_data: StrokeData | Record<string, unknown>
  preview_filename: string | null
  canvas_width: number
  canvas_height: number
  orientation?: DrawingOrientation
  position: number
  is_important: boolean
  is_urgent?: boolean
  due_date?: string | null
  created_at: string
  updated_at: string
}

export interface DrawingsTree {
  folders: DrawingFolder[]
  drawings: Drawing[]
}

// Tree view types
export interface TreeItem {
  id: string
  name: string
  type: 'folder' | 'note' | 'drawing'
  parentId: string | null
  position: number
  isImportant: boolean
  children?: TreeItem[]
  isExpanded?: boolean
}

// API request types
export interface CreateNoteRequest {
  title: string
  folder_id?: string | null
  description?: string
  content?: string
}

export interface UpdateNoteRequest {
  title?: string
  folder_id?: string | null
  description?: string
  content?: string
  position?: number
  is_important?: boolean
}

export interface CreateFolderRequest {
  name: string
  parent_id?: string | null
}

export interface UpdateFolderRequest {
  name?: string
  parent_id?: string | null
  position?: number
  is_important?: boolean
}

export interface MoveRequest {
  folder_id?: string | null
  parent_id?: string | null
  position: number
}
