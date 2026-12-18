import { exceptionFlow, methodFlow } from './flow.js'
import { diagramKind, label, obj } from './model.js'

// A slot belongs to a variable for its lifetime in one method invocation.
// Plan once per recording, so jumping backwards gives exactly the same layout.
// A growing collection can scroll inside its slot without moving the next row.
export function planMemory(frames) {
  const calls = []
  return frames.map((frame) => {
    const depth = frame.calls.length
    const finished = calls[depth + 1]?.flow
    calls.length = depth + 1
    if (!calls[depth] || frame.action === 'call') calls[depth] = { slots: [] }
    const call = calls[depth]
    if (frame.action === 'call') call.flow = methodFlow(frame, calls[depth - 1]?.frame)
    let flow = exceptionFlow(frame) || finished || call.flow
    const previous = call.frame
    const live = new Map(frame.vars.map((v) => [v.name, v]))
    // A block can end after an outer variable was first assigned inside it.
    // Keep any interior gaps until removing them can no longer move a live box.
    const slots = call.slots.slice()
    while (slots.length && !live.has(slots.at(-1).name)) slots.pop()
    const names = new Set(slots.map((slot) => slot.name))
    for (const { name } of frame.vars)
      if (!names.has(name)) slots.push({ name, shape: 'box', size: 0, chars: 0 })
    for (const slot of slots) {
      const item = live.get(slot.name)
      if (!item) continue
      const data = obj(frame, item.value)
      const kind = diagramKind(frame, item)
      if (kind === 'object' && data.type.length > 10) slot.wide = true
      if (
        !flow &&
        kind === 'object' &&
        frame.action === 'declare' &&
        data.type &&
        item.type !== data.type &&
        item.type !== 'var' &&
        !previous?.vars.some((v) => v.name === item.name)
      ) {
        flow = {
          nodes: [
            ['Reference', item.type + ' ' + item.name],
            ['Object', data.type],
          ],
          note:
            item.name + ' is declared as ' + item.type + ' and refers to a ' + data.type + ' object.',
        }
      }
      if (!data || (kind === 'object' && !data.items.length)) continue
      slot.size = Math.max(slot.size, data.size)
      if (['array', 'queue', 'list', 'linked', 'set', 'chain'].includes(kind)) {
        if (slot.shape === 'box') slot.shape = 'row'
        if (kind !== 'chain') {
          for (const value of data.items) {
            if (typeof value === 'string') slot.chars = Math.min(20, Math.max(slot.chars, value.length))
          }
        }
      } else if (kind === 'matrix') {
        slot.shape = 'matrixSlot'
        for (const ref of data.items) {
          const row = obj(frame, ref)?.items ?? [ref]
          slot.columns = Math.max(slot.columns || 1, row.length)
          for (const value of row)
            slot.chars = Math.min(20, Math.max(slot.chars, label(frame, value).length))
        }
      } else if (kind === 'object' || kind === 'map') slot.shape = 'fieldsSlot'
      else if (kind === 'stack' && slot.shape !== 'large') slot.shape = 'stack'
      else slot.shape = 'large'
    }
    call.slots = slots
    call.frame = frame
    return {
      previous,
      flow,
      returning: !!finished && flow === finished,
      methods: frame.calls.map((name, i) => calls[i + 1]?.flow?.name || name + '()'),
      slots: slots.map((slot) => ({ item: live.get(slot.name), slot })),
    }
  })
}
