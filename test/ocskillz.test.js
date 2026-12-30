import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { Agent } from "@opencode/plugin"
import { parse as parseYaml } from "yaml"
import ocskillz from "../plugin/ocskillz.js"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

function makeSkillEditor(preexisting = []) {
  const items = [...preexisting]
  return {
    list: () => items,
    get: (id) => items.find((s) => s.id === id),
    add: (skill) => items.push(skill),
    update: () => {},
    remove: () => {},
    items,
  }
}

function makeAgentEditor(declared) {
  const items = new Map(Object.entries(declared))
  return {
    list: () => [...items.values()],
    get: (id) => items.get(id),
    default: () => {},
    update: (id, fn) => {
      const agent = items.get(id) ?? Agent.Info.default(id)
      items.set(id, agent)
      fn(agent)
    },
    remove: (id) => items.delete(id),
    items,
  }
}

function makeCommandEditor() {
  const items = []
  return { add: (definition) => items.push(definition), items }
}

function readFrontmatter(file) {
  const content = fs.readFileSync(file, "utf8")
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  return parseYaml(match?.[1] ?? "") ?? {}
}

/**
 * Build a mock V2 plugin context. `declaredAgents` simulates agents that already
 * exist in user config; `builtinAgents` simulates agents that exist
 * regardless of user declarations (built-ins referenced by commands).
 */
function makeContext({ existingSkills = [], declaredAgents = {}, builtinAgents = {}, existingCommandNames = [] } = {}) {
  const skillEditor = makeSkillEditor(existingSkills)
  const agentEditor = makeAgentEditor(declaredAgents)
  const commandEditor = makeCommandEditor()
  const calls = { switchAgent: [], prompt: [] }

  const ctx = {
    skill: { transform: async (cb) => cb(skillEditor) },
    agent: {
      transform: async (cb) => cb(agentEditor),
      get: async ({ agentID }) => {
        const data = agentEditor.get(agentID) ?? builtinAgents[agentID]
        if (!data) throw new Error(`Agent not found: ${agentID}`)
        return { location: { directory: ROOT }, data }
      },
    },
    command: {
      list: async () => ({ location: { directory: ROOT }, data: existingCommandNames.map((name) => ({ name })) }),
      transform: async (cb) => cb(commandEditor),
    },
    session: {
      switchAgent: async (args) => calls.switchAgent.push(args),
      prompt: async (args) => calls.prompt.push(args),
    },
  }

  return { ctx, skillEditor, agentEditor, commandEditor, calls }
}

test("exports a stable plugin ID via the default export", () => {
  assert.equal(ocskillz.id, "ocskillz")
  assert.equal(typeof ocskillz.setup, "function")
})

test("registers every bundled skill", async () => {
  const { ctx, skillEditor } = makeContext()
  await ocskillz.setup(ctx)
  assert.ok(skillEditor.items.length > 20)
  assert.ok(skillEditor.items.some((s) => s.id === "git-commit"))
  assert.ok(skillEditor.items.every((s) => s.path && s.content))
})

test("does not replace a pre-existing skill with the same ID", async () => {
  const { ctx, skillEditor } = makeContext({
    existingSkills: [{ id: "git-commit", name: "mine", description: "user's own", path: "/x", content: "keep me" }],
  })
  await ocskillz.setup(ctx)
  const gitCommit = skillEditor.items.find((s) => s.id === "git-commit")
  assert.equal(gitCommit.content, "keep me")
  assert.equal(skillEditor.items.filter((s) => s.id === "git-commit").length, 1)
})

test("a namespaced MCP skill can share a bundled skill's display name", async () => {
  const remote = { id: "team:git-commit", name: "git-commit", content: "remote" }
  const { ctx, skillEditor } = makeContext({ existingSkills: [remote] })
  await ocskillz.setup(ctx)
  assert.equal(skillEditor.get(remote.id), remote)
  assert.ok(skillEditor.get("git-commit")?.content)
})

test("passes autoinvoke frontmatter through", async (t) => {
  const make = (id, frontmatter) => {
    const dir = path.join(ROOT, "skills", id)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, "SKILL.md"), `---\ndescription: test\n${frontmatter}---\nbody`)
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  }
  make("__autoinvoke_off__", "disable-model-invocation: true\n")
  make("__autoinvoke_meta__", "disable-model-invocation: true\nmetadata:\n  opencode/autoinvoke: true\n")

  const { ctx, skillEditor } = makeContext()
  await ocskillz.setup(ctx)
  const byId = (id) => skillEditor.items.find((s) => s.id === id)
  assert.equal(byId("__autoinvoke_off__").autoinvoke, false)
  assert.equal(byId("__autoinvoke_meta__").autoinvoke, true)
  assert.ok(!("autoinvoke" in byId("git-commit")))
})

test("registers the bundled agents without config stubs", async () => {
  const { ctx, agentEditor } = makeContext({
    declaredAgents: { unrelated: Agent.Info.default("unrelated") },
  })
  await ocskillz.setup(ctx)

  const modes = { "code-reviewer": "primary", planner: "primary", refactor: "subagent" }
  for (const [id, mode] of Object.entries(modes)) {
    const agent = agentEditor.get(id)
    assert.ok(agent, `${id} was not created`)
    assert.ok(agent.system.length > 0, `${id} has no system prompt`)
    assert.equal(agent.mode, mode)
    assert.ok(Array.isArray(agent.permissions) && agent.permissions.length > 0, `${id} has no permissions`)
  }

  assert.deepEqual(agentEditor.get("unrelated"), Agent.Info.default("unrelated"))
  assert.deepEqual([...agentEditor.items.keys()].sort(), ["code-reviewer", "planner", "refactor", "unrelated"])
})

test("preserves a meaningful user override instead of the bundled value", async () => {
  const { ctx, agentEditor } = makeContext({
    declaredAgents: {
      "code-reviewer": { ...Agent.Info.default("code-reviewer"), description: "custom description" },
    },
  })
  await ocskillz.setup(ctx)
  assert.equal(agentEditor.get("code-reviewer").description, "custom description")
})

test("hydrates the exact bundled agent modes", async () => {
  const { ctx, agentEditor } = makeContext({
    declaredAgents: {
      "code-reviewer": Agent.Info.default("code-reviewer"),
      planner: Agent.Info.default("planner"),
      refactor: Agent.Info.default("refactor"),
    },
  })
  await ocskillz.setup(ctx)
  assert.equal(agentEditor.get("code-reviewer").mode, "primary")
  assert.equal(agentEditor.get("planner").mode, "primary")
  assert.equal(agentEditor.get("refactor").mode, "subagent")
})

test("preserves a user-provided non-default mode override", async () => {
  const { ctx, agentEditor } = makeContext({
    declaredAgents: { planner: { ...Agent.Info.default("planner"), mode: "all" } },
  })
  await ocskillz.setup(ctx)
  assert.equal(agentEditor.get("planner").mode, "all")
})

test("preserves the order of native agent permission rules", async () => {
  const { ctx, agentEditor } = makeContext({
    declaredAgents: { refactor: Agent.Info.default("refactor") },
  })
  await ocskillz.setup(ctx)
  const rules = agentEditor.get("refactor").permissions
  assert.deepEqual(rules, readFrontmatter(path.join(ROOT, "agents", "refactor.md")).permissions)
  assert.ok(rules.every((rule) => "action" in rule && "resource" in rule && "effect" in rule))
  assert.ok(!rules.some((rule) => rule.action === "bash" || rule.action === "write" || rule.action === "patch"))
})

test("expands ~/ in path-action permission resources", async () => {
  const { ctx, agentEditor } = makeContext()
  await ocskillz.setup(ctx)
  const planDir = path.join(os.homedir(), ".opencode", "plan", "*")
  const rules = agentEditor.get("planner").permissions
  for (const action of ["edit", "external_directory"]) {
    assert.ok(rules.some((rule) => rule.action === action && rule.resource === planDir && rule.effect === "allow"))
  }
  assert.ok(!rules.some((rule) => rule.action !== "shell" && String(rule.resource).startsWith("~")))
})

test("skips a command name that already exists", async () => {
  const { ctx, commandEditor } = makeContext({ existingCommandNames: ["walkthrough"] })
  await ocskillz.setup(ctx)
  assert.ok(!commandEditor.items.some((c) => c.name === "walkthrough"))
  assert.ok(commandEditor.items.some((c) => c.name === "bug-hunter"))
})

test("registers all eleven bundled commands when nothing collides", async () => {
  const { ctx, commandEditor } = makeContext()
  await ocskillz.setup(ctx)
  const names = commandEditor.items.map((c) => c.name).sort()
  assert.deepEqual(names, ["axiomatic-design", "bug-hunter", "clean-init", "code-reorganizer", "handoff", "retro", "review-prs", "ste", "test", "wait-what", "walkthrough"])
})

test("no bundled command targets a subagent-only agent", () => {
  const modes = {
    build: "primary",
    plan: "primary",
    general: "subagent",
    explore: "subagent",
  }
  for (const file of fs.readdirSync(path.join(ROOT, "agents")).filter((name) => name.endsWith(".md"))) {
    modes[file.slice(0, -3)] = readFrontmatter(path.join(ROOT, "agents", file)).mode
  }

  for (const file of fs.readdirSync(path.join(ROOT, "commands")).filter((name) => name.endsWith(".md"))) {
    const agent = readFrontmatter(path.join(ROOT, "commands", file)).agent
    assert.notEqual(modes[agent], "subagent", `${file} targets subagent-only agent '${agent}'`)
  }
})

test("replaces $ARGUMENTS with the invocation text", async () => {
  const { ctx, commandEditor, calls } = makeContext({
    builtinAgents: { build: { ...Agent.Info.default("build"), mode: "primary" } },
  })
  await ocskillz.setup(ctx)
  const cleanInit = commandEditor.items.find((c) => c.name === "clean-init")
  await cleanInit.execute({ sessionID: "s1", prompt: { text: "focus on security" }, delivery: "steer" })
  assert.ok(calls.prompt[0].text.includes("focus on security"))
  assert.ok(!calls.prompt[0].text.includes("$ARGUMENTS"))
})

test("inserts dollar sequences literally into command templates", async () => {
  const { ctx, commandEditor, calls } = makeContext()
  await ocskillz.setup(ctx)
  const command = commandEditor.items.find((c) => c.name === "ste")
  const text = "$$ $& $` $' $ARGUMENTS"
  await command.execute({ sessionID: "s1", prompt: { text }, delivery: "queue" })
  assert.ok(calls.prompt[0].text.includes(`Target: ${text}`))
})

test("appends non-empty arguments after a blank line when there is no placeholder", async () => {
  const { ctx, commandEditor, calls } = makeContext({
    builtinAgents: { build: { ...Agent.Info.default("build"), mode: "primary" } },
  })
  await ocskillz.setup(ctx)
  const bugHunter = commandEditor.items.find((c) => c.name === "bug-hunter")
  await bugHunter.execute({ sessionID: "s1", prompt: { text: "look at auth.ts" }, delivery: "queue" })
  assert.ok(calls.prompt[0].text.endsWith("\n\nlook at auth.ts"))
})

test("switches to the command's configured agent before submitting the prompt", async () => {
  const { ctx, commandEditor, calls } = makeContext({
    builtinAgents: { build: { ...Agent.Info.default("build"), mode: "primary" } },
  })
  await ocskillz.setup(ctx)
  const test_ = commandEditor.items.find((c) => c.name === "test")
  await test_.execute({ sessionID: "s1", prompt: { text: "" }, delivery: "steer" })
  assert.deepEqual(calls.switchAgent[0], { sessionID: "s1", agent: "build" })
})

test("does not switch to a subagent-only agent", async (t) => {
  const file = path.join(ROOT, "commands", "__subagent_only_test__.md")
  fs.writeFileSync(file, "---\ndescription: targets a subagent-only agent\nagent: general\n---\n\nDo it.")
  t.after(() => fs.rmSync(file, { force: true }))

  const { ctx, commandEditor, calls } = makeContext({
    builtinAgents: { general: { ...Agent.Info.default("general"), mode: "subagent" } },
  })
  await ocskillz.setup(ctx)
  const command = commandEditor.items.find((c) => c.name === "__subagent_only_test__")
  await command.execute({ sessionID: "s1", prompt: { text: "" }, delivery: "steer" })
  assert.equal(calls.switchAgent.length, 0)
})

test("does not switch when the command's agent does not exist", async (t) => {
  const file = path.join(ROOT, "commands", "__missing_agent_test__.md")
  fs.writeFileSync(file, "---\ndescription: targets a missing agent\nagent: nope\n---\n\nDo it.")
  t.after(() => fs.rmSync(file, { force: true }))

  const { ctx, commandEditor, calls } = makeContext()
  await ocskillz.setup(ctx)
  const command = commandEditor.items.find((c) => c.name === "__missing_agent_test__")
  await command.execute({ sessionID: "s1", prompt: { text: "" }, delivery: "steer" })
  assert.equal(calls.switchAgent.length, 0)
  assert.equal(calls.prompt.length, 1)
})

test("preserves prompt attachments and delivery mode", async () => {
  const { ctx, commandEditor, calls } = makeContext({
    builtinAgents: { plan: { ...Agent.Info.default("plan"), mode: "primary" } },
  })
  await ocskillz.setup(ctx)
  const walkthrough = commandEditor.items.find((c) => c.name === "walkthrough")
  const files = [{ uri: "file:///README.md" }]
  await walkthrough.execute({ sessionID: "s1", prompt: { text: "42", files }, delivery: "queue" })
  assert.deepEqual(calls.prompt[0].files, files)
  assert.equal(calls.prompt[0].delivery, "queue")
})

test("isolates a malformed skill document without breaking other registrations", async (t) => {
  const dir = path.join(ROOT, "skills", "__malformed_test__")
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, "SKILL.md"), "---\n[not a mapping]\n---\nbody")
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

  const { ctx, skillEditor } = makeContext()
  await ocskillz.setup(ctx)
  assert.ok(!skillEditor.items.some((s) => s.id === "__malformed_test__"))
  assert.ok(skillEditor.items.some((s) => s.id === "git-commit"))
})

test("isolates a malformed command document without breaking other registrations", async (t) => {
  const file = path.join(ROOT, "commands", "__malformed_test__.md")
  fs.writeFileSync(file, "---\ndescription: broken\n---\n")
  t.after(() => fs.rmSync(file, { force: true }))

  const { ctx, commandEditor } = makeContext()
  await ocskillz.setup(ctx)
  assert.ok(!commandEditor.items.some((c) => c.name === "__malformed_test__"))
  assert.ok(commandEditor.items.some((c) => c.name === "bug-hunter"))
})

function writeFixture(t, file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
  t.after(() => fs.rmSync(file, { force: true }))
}

test("skips a skill without a description and names the file in the warning", async (t) => {
  const dir = path.join(ROOT, "skills", "__no_description_test__")
  writeFixture(t, path.join(dir, "SKILL.md"), "---\nname: x\n---\nbody")
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const warn = t.mock.method(console, "warn", () => {})

  const { ctx, skillEditor } = makeContext()
  await ocskillz.setup(ctx)
  assert.ok(!skillEditor.items.some((s) => s.id === "__no_description_test__"))
  assert.ok(skillEditor.items.some((s) => s.id === "git-commit"))
  assert.ok(
    warn.mock.calls.some((call) => call.arguments[0].endsWith("skills/__no_description_test__/SKILL.md: missing description")),
  )
})

test("registers any agent file found in agents/", async (t) => {
  writeFixture(
    t,
    path.join(ROOT, "agents", "__discovered_test__.md"),
    "---\ndescription: discovered\nmode: subagent\n---\nDiscovered prompt.",
  )
  const { ctx, agentEditor } = makeContext()
  await ocskillz.setup(ctx)
  const agent = agentEditor.get("__discovered_test__")
  assert.equal(agent.mode, "subagent")
  assert.equal(agent.system, "Discovered prompt.")
})

test("skips an agent without a description", async (t) => {
  writeFixture(t, path.join(ROOT, "agents", "__no_description_test__.md"), "---\nmode: subagent\n---\nPrompt.")
  const warn = t.mock.method(console, "warn", () => {})
  const { ctx, agentEditor } = makeContext()
  await ocskillz.setup(ctx)
  assert.ok(!agentEditor.items.has("__no_description_test__"))
  assert.ok(warn.mock.calls.some((call) => call.arguments[0].endsWith("agents/__no_description_test__.md: missing description")))
})

test("skips only the affected agent when a permission rule is malformed", async (t) => {
  const id = "__bad_rule_test__"
  const warn = t.mock.method(console, "warn", () => {})
  for (const rule of ["null", "{action: edit, resource: '*', effect: typo}"]) {
    writeFixture(t, path.join(ROOT, "agents", `${id}.md`),
      `---\ndescription: test\nmode: primary\npermissions:\n  - ${rule}\n---\nPrompt.`)
    const { ctx, agentEditor } = makeContext()
    await ocskillz.setup(ctx)
    assert.equal(agentEditor.get(id), undefined)
    assert.ok(agentEditor.get("planner"))
  }
  assert.equal(warn.mock.calls.filter((call) => call.arguments[0].includes(id)).length, 2)
})

test("keeps the host default permissions when an agent declares none", async (t) => {
  writeFixture(t, path.join(ROOT, "agents", "__no_permissions_test__.md"), "---\ndescription: d\nmode: subagent\n---\nPrompt.")
  const { ctx, agentEditor } = makeContext()
  await ocskillz.setup(ctx)
  assert.deepEqual(agentEditor.get("__no_permissions_test__").permissions, Agent.Info.default("__no_permissions_test__").permissions)
})

test("keeps the host default permissions when an agent declares a V1 map", async (t) => {
  writeFixture(
    t,
    path.join(ROOT, "agents", "__map_permissions_test__.md"),
    "---\ndescription: d\nmode: subagent\npermissions:\n  read: allow\n---\nPrompt.",
  )
  const { ctx, agentEditor } = makeContext()
  await ocskillz.setup(ctx)
  const agent = agentEditor.get("__map_permissions_test__")
  assert.ok(Array.isArray(agent.permissions))
  assert.deepEqual(agent.permissions, Agent.Info.default("__map_permissions_test__").permissions)
})

test("the npm tarball contains every tracked packaged file", () => {
  const packed = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
  )
  const inTarball = new Set(packed[0].files.map((file) => file.path))
  const tracked = execFileSync(
    "git",
    ["ls-files", "-z", "--", "plugin", "index.js", "skills", "agents", "commands", "docs", "LICENSE", "LICENSE-CC-BY-4.0"],
    { cwd: ROOT, encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean)
  const missing = tracked.filter((file) => !inTarball.has(file))
  assert.deepEqual(missing, [], `tracked files missing from the tarball:\n${missing.join("\n")}`)
})
