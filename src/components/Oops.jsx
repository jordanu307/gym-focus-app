// If a screen breaks, show this instead of an empty page. Nothing saved is touched.
import { Component } from "react";
import { exportData } from "../lib/export.js";

export default class Oops extends Component {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  componentDidCatch(error) { console.error("Spotter:", error); }
  render() {
    if (!this.state.broke) return this.props.children;
    return <main className="oops" role="alert">
      <h1>Something broke</h1>
      <p>Your workouts are still saved on this phone.</p>
      <button className="btn accent wide" onClick={() => location.reload()}>Open Spotter again</button>
      <button className="btn panel wide" onClick={exportData}>Save my workouts to a file</button>
    </main>;
  }
}
