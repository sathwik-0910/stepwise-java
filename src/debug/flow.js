import { obj } from './model.js'

// The recorded method owner and receiver come from Java. The expression at the
// call site supplies the reference name only when we can match it to a local.
export function methodFlow(entry, caller) {
  const method = entry.calls.at(-1)
  const owner = entry.owner
  const name = (owner && !entry.constructorCall ? owner + '.' : '') + method + '()'
  const receiver = entry.vars.find((v) => v.name === 'this')
  const actual = obj(entry, receiver?.value)?.type
  const expression = entry.caller?.code || ''
  const escaped = method.replaceAll('$', '\\$')
  const matches = [...expression.matchAll(new RegExp('([\\w$]+)\\s*\\.\\s*' + escaped + '\\s*\\(', 'g'))]
  const reference = matches.length === 1 && caller?.vars.find((v) => v.name === matches[0][1])
  const origin = entry.calls.at(-2)
  const start = ['Caller', origin ? origin + '()' : 'Program']
  const nodes = []
  let note = 'Java enters ' + name + '.'
  if (entry.constructorCall) {
    nodes.push(start, ['New object', 'new ' + method])
    note = 'Java runs ' + name + ' to initialize the object.'
  } else if (actual) {
    const local = reference && obj(caller, reference.value)?.type === actual ? reference : null
    nodes.push(local ? ['Reference', local.type + ' ' + local.name] : start, ['Object', actual])
    note =
      (local ? local.name + ' refers to a ' + actual + ' object. ' : '') + 'Java calls ' + name + '.'
  } else nodes.push(start)
  nodes.push([entry.constructorCall ? 'Constructor' : 'Method', name])
  return { nodes, note, name }
}

export function exceptionFlow(frame) {
  const { action, fault } = frame
  const nodes = []
  if (fault) {
    if (fault.line) nodes.push(['Line ' + fault.line, fault.code || 'Operation'])
    nodes.push(['Exception', fault.type])
    if (action === 'catch') nodes.push(['Handler', 'catch'])
    if (action === 'uncaught') nodes.push(['Uncaught', 'Stop'])
  } else if (action === 'finally') {
    nodes.push(['After', 'try / catch'], ['Cleanup', 'finally'])
  } else if (action === 'try') {
    nodes.push(['Enter', 'try'], ['Next', 'Run protected code'])
  }
  return nodes.length ? { nodes } : null
}
