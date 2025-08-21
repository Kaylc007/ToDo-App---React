// index.jsx
// Purpose: App entry point – mount <App/> to the DOM.
// Why: Single place that wires React into the HTML root.
//
// Note:  On React 17 (per package.json), so ReactDOM.render is correct.


import React from "react";
import ReactDOM from "react-dom";
import App from "./App";

ReactDOM.render(<App />, document.getElementById("root"));
