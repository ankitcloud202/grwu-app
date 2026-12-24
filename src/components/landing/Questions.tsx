import { Reveal } from "@/components/motion/Reveal";
import theme from "./theme.module.css";
import styles from "./Questions.module.css";

const QUESTIONS = [
  ["Who can see my rehearsals?", "Only you. Your team owner sees that you practised and when. They see a run's score only if you share it."],
  ["What happens to my deck and my voice?", "Your deck, transcripts and feedback stay in your account. Your audio is not kept. Ask us and we delete everything."],
  ["How is the score made?", "GRWU reads your rehearsal against your brief: the messages you landed, your answers to the hard questions, your delivery and your timing. Delivery is your pace, your filler words and how clear your sentences are."],
  ["Does my accent affect it?", "No. We never score your accent."],
  ["What do I need to start?", "A browser and a microphone. Rehearsals are in English during the pilot."],
];

/** The heading takes the first of six equal places and the five questions take the rest, so nothing is left over. */
export function Questions() {
  return (
    <section id="questions" data-at="1800" data-tone="day" className={`${theme.light} ${theme.pad} ${theme.screen}`}>
      <div className={styles.questions}>
        <h2 className={`${theme.h2} ${styles.title}`}>Before you ask.</h2>
        <Reveal as="dl" className={styles.list}>
          {QUESTIONS.map(([q, a]) => (
            <div key={q}>
              <dt className={theme.h3}>{q}</dt>
              <dd>{a}</dd>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
