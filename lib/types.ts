export type User = {
  id: number
  email: string
  name: string
}

export type Child = {
  id: number
  firstName: string
  lastName: string
  birthDate: Date
  picture?: string | null
  createdBy: number
}

export type Timer = {
  id: number
  childId?: number | null
  userId: number
  startTime: Date
  name?: string | null
  timerType?: string | null
  active: boolean
  child?: Child
}

export type Feeding = {
  id: number
  childId: number
  userId: number
  startTime: Date
  endTime?: Date | null
  duration?: number | null
  type: 'breast_milk' | 'formula' | 'fortified_breast_milk' | 'solid_food'
  method?: 'bottle' | 'left_breast' | 'right_breast' | 'both_breasts' | 'parent_fed' | 'self_fed' | null
  amount?: number | null
  notes?: string | null
  child?: Child
  user?: User
}

export type Sleep = {
  id: number
  childId: number
  userId: number
  startTime: Date
  endTime?: Date | null
  duration?: number | null
  isNap?: boolean | null
  notes?: string | null
  child?: Child
  user?: User
}

export type DiaperChange = {
  id: number
  childId: number
  userId: number
  time: Date
  wet: boolean
  solid: boolean
  color?: 'black' | 'brown' | 'green' | 'yellow' | null
  amount?: 'small' | 'medium' | 'large' | null
  notes?: string | null
  child?: Child
  user?: User
}

export type TummyTime = {
  id: number
  childId: number
  userId: number
  startTime: Date
  endTime?: Date | null
  duration?: number | null
  milestone?: string | null
  notes?: string | null
  child?: Child
  user?: User
}

export type Activity = (Feeding | Sleep | DiaperChange | TummyTime) & {
  activityType: 'feeding' | 'sleep' | 'diaper' | 'tummy_time'
}
