// About saab.org: where the tests came from (Elias Saab) and what this site is.
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "About — saab.org", description: "saab.org was created by Elias Saab, PhD, Professor Emeritus of Mathematics at the University of Missouri." };

export default function About() {
  return (
    <main className="wrap wrapNarrow about">
      <Link href="/" className="crumb">← All tests</Link>
      <h1>About saab.org</h1>
      <p className="lede">saab.org is the brainchild of <strong>Elias Saab, PhD</strong>.</p>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>How it started</h2>
        <p>
          Elias Saab first wrote these tests for his own children, to help them learn math and vocabulary as they were
          growing up: arithmetic drills, fractions, word lists. As they moved through high school and college the tests
          grew with them, into algebra, trigonometry, calculus, competition math and the actuarial exams, to help with
          their coursework.
        </p>
        <p>Naturally, the same tests were later put to work for his grandchildren.</p>
        <p>
          The original site ran from 1999 as a collection of Perl/CGI programs. Thousands of problem templates generate
          fresh numbers every time, each with a worked solution.
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Elias Saab</h2>
        <p>
          Elias Saab is Professor Emeritus and former Chair of the Department of Mathematics at the
          University of Missouri. His research is in functional analysis: the geometry of Banach spaces, the
          Radon–Nikodym property, Pettis integration and operator theory.
        </p>
        <ul>
          <li>PhD in Mathematics, University of Illinois at Urbana-Champaign, 1979. Thesis: <em>The Radon-Nikodym Property, Weak K-Analyticity and Universal Measurability</em>, advised by J. Jerry Uhl, Jr.</li>
          <li>Advisor of doctoral students at the University of Missouri.</li>
          <li>Frequent collaborator of Paulette Saab, Nigel Kalton and J. Jerry Uhl, Jr.</li>
        </ul>
        <p className="small">
          <a href="https://math.missouri.edu/people/emeritus/saab-0" rel="noopener">University of Missouri</a>
          {" · "}<a href="https://scholar.google.com/citations?user=pWE1ttEAAAAJ&hl=en" rel="noopener">Google Scholar</a>
          {" · "}<a href="https://www.mathgenealogy.org/id.php?id=4670" rel="noopener">Mathematics Genealogy Project</a>
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Other people&rsquo;s work</h2>
        <p>
          The 28 <strong>maths online</strong> tests (sets, numbers, terms, equations, functions, sequences,
          derivatives and integrals) are the work of <strong>Franz Embacher</strong> and <strong>Petra
          Oberhuemer</strong> at the University of Vienna. Their project, started in 1998, set out to build a modern
          mathematics learning site on the web. saab.org mirrored their tests; this version keeps their questions and
          pictures and redraws the puzzles. Visit{" "}
          <a href="https://www.univie.ac.at/future.media/moe/" rel="noopener">maths online</a>.
        </p>
        <p>
          Words in the vocabulary tests can be looked up in <em>Webster&rsquo;s Revised Unabridged Dictionary</em>{" "}
          (1913), which is in the public domain.
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>This version of the site</h2>
        <p>
          In 2026 the site was rebuilt as a modern web app. The problems are still his: the original templates are run
          to produce the problem banks, and the drills are faithful ports of his programs. The rebuild adds things a
          family site could not have in 1999: math that reads aloud for screen readers, spaced review of missed
          problems, skill levels, printable tests and a phone-friendly layout. A few newer sections, such as the
          Grade 3 track and the coordinate-plane problems, were written for the rebuild in the same spirit.
        </p>
        <p>
          It is free, with no accounts, no ads and no tracking. Progress is kept only in your browser.
        </p>
      </div>
    </main>
  );
}
