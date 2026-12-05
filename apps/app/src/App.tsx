import { subjects } from "@uttar/content";

// A placeholder until the app is ported (#5). It reads the Subject catalogue
// so the build proves the app can use @uttar/content.
export function App() {
  return (
    <main>
      <h1>Uttar</h1>
      <p>The new Uttar app is being built. Practice Papers for {subjects.length} CBSE Subjects are coming soon.</p>
    </main>
  );
}
