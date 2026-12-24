import { useState, type FormEvent } from 'react';
import { Screen } from '../components/Screen';
import { copy } from '../content/copy';
import { normalizeParticipant, parseVersion, type VersionNumber } from './studyConfig';

type Field = 'participant' | 'version' | 'name1' | 'name2';

export interface StudyStart {
  participant: string;
  version: VersionNumber;
  names: [string, string];
}

/** First screen of the study: participant number, version number and the two first names. */
export function StudyStartScreen({ onStart }: { onStart: (start: StudyStart) => void }) {
  const text = copy.study.start;
  const [values, setValues] = useState<Record<Field, string>>({ participant: '', version: '', name1: '', name2: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const participant = normalizeParticipant(values.participant);
    const version = parseVersion(values.version);
    const name1 = values.name1.trim();
    const name2 = values.name2.trim();
    const found: Partial<Record<Field, string>> = {};
    if (!participant) found.participant = text.errors.participant;
    if (!version) found.version = text.errors.version;
    if (!name1) found.name1 = text.errors.name1;
    if (!name2) found.name2 = text.errors.name2;
    setErrors(found);
    if (participant && version && name1 && name2) {
      onStart({ participant, version, names: [name1, name2] });
    } else {
      document.getElementById(`study-${Object.keys(found)[0]}`)?.focus();
    }
  };

  const field = (id: Field, label: string, props: { placeholder?: string; inputMode?: 'numeric' | 'text'; maxLength: number }) => (
    <div className="study-start__field">
      <label htmlFor={`study-${id}`}>{label}</label>
      <input
        id={`study-${id}`}
        value={values[id]}
        onChange={(e) => {
          setValues({ ...values, [id]: e.target.value });
          if (errors[id]) setErrors({ ...errors, [id]: undefined });
        }}
        autoComplete="off"
        autoCapitalize={id.startsWith('name') ? 'words' : 'characters'}
        spellCheck={false}
        aria-invalid={!!errors[id]}
        aria-describedby={errors[id] ? `study-${id}-error` : undefined}
        {...props}
      />
      {errors[id] && (
        <p id={`study-${id}-error`} className="about__missing" role="alert">{errors[id]}</p>
      )}
    </div>
  );

  return (
    <Screen className="screen--intro screen--study">
      <div className="intro">
        <div className="intro__hero">
          <h1>{text.title}</h1>
          <p className="intro__lead">{text.lead}</p>
        </div>
        <form onSubmit={submit} className="intro__form study-start" noValidate>
          {field('participant', text.participantLabel, { placeholder: text.participantPlaceholder, maxLength: 6 })}
          {field('version', text.versionLabel, { placeholder: text.versionPlaceholder, inputMode: 'numeric', maxLength: 2 })}
          {field('name1', text.name1Label, { placeholder: text.namePlaceholder, maxLength: 40 })}
          {field('name2', text.name2Label, { placeholder: text.namePlaceholder, maxLength: 40 })}
          <button type="submit" className="btn btn--primary">{text.submit}</button>
        </form>
      </div>
    </Screen>
  );
}
