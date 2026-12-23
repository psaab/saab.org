"use client";
// The text of the About page (app/about/page.tsx), in the page's language.
import Link from "@/components/Link";
import { useT } from "@/lib/lang";

export default function AboutText() {
  const { t, tx } = useT();
  return (
    <main className="wrap wrapNarrow about">
      <Link href="/" className="crumb">{t("← All tests")}</Link>
      <h1>{t("About saab.org")}</h1>
      <p className="lede">{tx("saab.org is the brainchild of {name}.", { name: <strong>{t("Elias Saab, PhD")}</strong> })}</p>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t("How it started")}</h2>
        <p>
          {t("Elias Saab first wrote these tests for his own children, to help them learn math and vocabulary as they were growing up: arithmetic drills, fractions, word lists. As they moved through high school and college the tests grew with them, into algebra, trigonometry, calculus, competition math and the actuarial exams, to help with their coursework.")}
        </p>
        <p>{t("Naturally, the same tests were later put to work for his grandchildren.")}</p>
        <p>
          {t("The original site ran from 1999 as a collection of Perl/CGI programs. Thousands of problem templates generate fresh numbers every time, each with a worked solution.")}
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t("Elias Saab")}</h2>
        <p>
          {t("Elias Saab is Professor Emeritus and former Chair of the Department of Mathematics at the University of Missouri. His research is in functional analysis: the geometry of Banach spaces, the Radon–Nikodym property, Pettis integration and operator theory.")}
        </p>
        <ul>
          <li>{tx("PhD in Mathematics, University of Illinois at Urbana-Champaign, 1979. Thesis: {thesis}, advised by J. Jerry Uhl, Jr.", { thesis: <em>The Radon-Nikodym Property, Weak K-Analyticity and Universal Measurability</em> })}</li>
          <li>{t("Advisor of doctoral students at the University of Missouri.")}</li>
          <li>{t("Frequent collaborator of Paulette Saab, Nigel Kalton and J. Jerry Uhl, Jr.")}</li>
        </ul>
        <p className="small">
          <a href="https://math.missouri.edu/people/emeritus/saab-0" rel="noopener">{t("University of Missouri")}</a>
          {" · "}<a href="https://scholar.google.com/citations?user=pWE1ttEAAAAJ&hl=en" rel="noopener">{t("Google Scholar")}</a>
          {" · "}<a href="https://www.mathgenealogy.org/id.php?id=4670" rel="noopener">{t("Mathematics Genealogy Project")}</a>
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t("Other people’s work")}</h2>
        <p>
          {tx("The 28 {moe} tests (sets, numbers, terms, equations, functions, sequences, derivatives and integrals) are the work of {franz} and {petra} at the University of Vienna. Their project, started in 1998, set out to build a modern mathematics learning site on the web. saab.org mirrored their tests; this version keeps their questions and pictures and redraws the puzzles. Visit {link}.", {
            moe: <strong>{t("maths online")}</strong>, franz: <strong>Franz Embacher</strong>, petra: <strong>Petra Oberhuemer</strong>,
            link: <a href="https://www.univie.ac.at/future.media/moe/" rel="noopener">{t("maths online")}</a>,
          })}
        </p>
        <p>
          {tx("Words in the vocabulary tests can be looked up in {book} (1913), which is in the public domain.", { book: <em>Webster’s Revised Unabridged Dictionary</em> })}
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t("This version of the site")}</h2>
        <p>
          {t("In 2026 the site was rebuilt as a modern web app. The problems are still his: the original templates are run to produce the problem banks, and the drills are faithful ports of his programs. The rebuild adds things a family site could not have in 1999: math that reads aloud for screen readers, spaced review of missed problems, skill levels, printable tests and a phone-friendly layout. A few newer sections, such as the Grade 3 track and the coordinate-plane problems, were written for the rebuild in the same spirit.")}
        </p>
        <p>
          {t("It is free, with no accounts, no ads and no tracking. Progress is kept only in your browser.")}
        </p>
      </div>
    </main>
  );
}
