"""The iPhone app's side of the bridge, for tests: it says yes to everything and remembers what it was asked."""
APP = """window.said = []; window.answers = { ready: false, share: true, alerts: true, signIn: null };
window.webkit = { messageHandlers: { spotter: { postMessage: async (m) => { said.push(m); return m.do in answers ? answers[m.do] : true; } } } };"""
