# Minimal React Site: Study Guide & Documentation

This document explains everything about how we built this minimal React website from scratch. It is designed to help you understand the architecture, the tools used, and how everything connects together.

## 1. Project Scaffolding with Vite

**What we did:** We used a tool called **Vite** to create the initial project structure.
**Command:** `npx create-vite@latest minimal-site --template react`

**Why Vite?** 
Before tools like Vite existed, setting up a React project meant configuring complicated tools like Webpack manually. Vite does all that heavy lifting for you. It provides a lightning-fast development server (the thing that runs on `localhost:5173`) and automatically processes modern JavaScript (JSX) and CSS so the browser can understand it.

## 2. Setting Up Routing (`react-router-dom`)

Since React is a "Single-Page Application" (SPA) library, it doesn't navigate between actual physical HTML pages when you click a link. Instead, JavaScript swaps out the content on the screen dynamically. 

To manage this, we installed a library called `react-router-dom`.

**How it works in `src/App.jsx`:**
- **`<HashRouter>`**: Wraps the whole app. It keeps track of the URL. (We used `HashRouter` instead of `BrowserRouter` because it makes deploying to GitHub Pages much easier by placing a `#` in the URL, preventing 404 errors).
- **`<nav>` and `<NavLink>`**: This is our navigation bar. `<NavLink>` is a special React Router component that automatically knows when it is "active" (i.e., when you are currently on that page). We use this to apply a special `.active` CSS class to highlight the button.
- **`<Routes>` and `<Route>`**: This acts like a switchboard. It looks at the current URL (e.g., `/food`) and decides which React component to render on the screen.

## 3. Project Structure & Components

We organized the project into dedicated folders for scalability:
- `/src/food/Food.jsx`
- `/src/services/Services.jsx`
- `/src/product/Product.jsx`

**What is a Component?**
In React, a component is just a JavaScript function that returns HTML-like syntax called JSX. 
For example, `Food.jsx` is extremely simple:
```jsx
export default function Food() {
  return (
    <div className="page-content">
      <h2>Food Section</h2>
      <p>Placeholder for food content.</p>
    </div>
  );
}
```
By keeping these components in separate folders, you can easily add specific CSS files, images, or child components for the "Food" section later without cluttering the rest of the project.

## 4. Styling (`src/index.css`)

We used standard Vanilla CSS to achieve a clean, modern aesthetic without overcomplicating things with heavy frameworks.

**Key Concepts Used:**
- **CSS Variables (Custom Properties):** 
  At the top of the file in the `:root` selector, we defined colors (e.g., `--primary: #6366f1;`). This acts as a central theme. If you want to change your primary brand color, you only change it in one place, and the whole site updates.
- **Flexbox:**
  We used `display: flex;` on the `.navbar` to neatly align the buttons side-by-side with a gap between them.
- **Hover & Active States:**
  We added `.nav-btn:hover` to give a subtle background change when the mouse hovers over a button. 
  We added `.nav-btn.active` to make the currently selected button pop with a vibrant background color and shadow.
- **CSS Animations:**
  We added a subtle `@keyframes fadeIn` animation to the `.main-content` container. Every time you click a navigation button and a new component loads, it smoothly fades and slides up into view.

## 5. The Entry Point (`src/main.jsx`)

This is the very first file that runs when your website loads in the browser. 
It does two crucial things:
1. It imports the global CSS (`import './index.css'`).
2. It takes your main `<App />` component and injects it into the empty `<div id="root"></div>` found in the root `index.html` file. 

## Summary Checklist for Expansion
If you want to add a new section to the website (e.g., "About Us"):
1. Create a new folder and file: `src/about/About.jsx`
2. Write a basic component exporting an `About` function.
3. Open `src/App.jsx`.
4. Import your new component at the top: `import About from './about/About';`
5. Add a new button in the `<nav>`: `<NavLink to="/about" ...>About</NavLink>`
6. Add a new route in `<Routes>`: `<Route path="/about" element={<About />} />`
