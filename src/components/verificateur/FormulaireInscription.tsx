/**
 * Formulaire d'inscription dans le rapport : adresse, listes, accord, puis envoi
 * à Brevo au clic sur « M’inscrire » (inscription/envoi.ts). Aucune case n'est
 * cochée d'avance ; la liste du rappel l'est seulement quand la personne vient
 * de répondre « Oui, me le rappeler » au bandeau. Même balisage que la version
 * compacte de la page des règles (InscriptionCompacte.astro).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { INSCRIPTION } from '../../content/interface.fr';
import { PAGES_DU_SITE, SITE, type ListeInscription } from '../../content/site';
import { envoyerInscription, validerSaisie, type ChampEnFaute } from '../inscription/envoi';

const TEXTES = INSCRIPTION.formulaire;
const { champs } = SITE.inscription;

interface Proprietes {
  /** Listes proposées, dans l'ordre des cases. */
  listes: readonly ListeInscription[];
  /** Vrai dès qu'un des formulaires de la page a été envoyé : la confirmation le remplace. */
  envoyee: boolean;
  onEnvoyee: () => void;
  /** Change à chaque « Oui, me le rappeler » : coche le rappel et place le focus sur l'adresse. */
  demandeRappel?: number | undefined;
}

export function FormulaireInscription({ listes, envoyee, onEnvoyee, demandeRappel = 0 }: Proprietes) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [cochees, setCochees] = useState<ReadonlySet<ListeInscription>>(new Set());
  const [consentement, setConsentement] = useState(false);
  const [enFaute, setEnFaute] = useState<readonly ChampEnFaute[]>([]);
  const [envoi, setEnvoi] = useState<'pret' | 'en-cours' | 'adresse-refusee' | 'echec'>('pret');
  const champEmail = useRef<HTMLInputElement>(null);
  const premiereListe = useRef<HTMLInputElement>(null);
  const caseConsentement = useRef<HTMLInputElement>(null);
  const piege = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);
  const envoyeIci = useRef(false);

  useEffect(() => {
    if (demandeRappel === 0 || !listes.includes('rappel')) return;
    setCochees((actuelles) => new Set([...actuelles, 'rappel']));
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    champEmail.current?.scrollIntoView({ block: 'center', behavior: reduit ? 'auto' : 'smooth' });
    champEmail.current?.focus({ preventScroll: true });
  }, [demandeRappel, listes]);

  // Le bouton disparaît avec le formulaire : le focus passe à la confirmation qui le remplace.
  useEffect(() => {
    if (envoyee && envoyeIci.current) confirmation.current?.focus();
  }, [envoyee]);

  if (envoyee) {
    return (
      <p className="v-formulaire-inscription__confirmation" role="status" tabIndex={-1} ref={confirmation}>
        {TEXTES.confirmation}
      </p>
    );
  }

  const soumettre = async () => {
    if (envoi === 'en-cours') return;
    const saisie = {
      email,
      listes: listes.filter((liste) => cochees.has(liste)),
      consentement,
      piege: piege.current?.value ?? '',
    };
    const fautes = validerSaisie(saisie);
    setEnFaute(fautes);
    if (fautes[0]) {
      setEnvoi('pret');
      ({ email: champEmail, listes: premiereListe, consentement: caseConsentement })[fautes[0]].current?.focus();
      return;
    }
    setEnvoi('en-cours');
    const resultat = await envoyerInscription(saisie);
    if (resultat === 'envoyee') {
      envoyeIci.current = true;
      onEnvoyee();
      return;
    }
    setEnvoi(resultat);
    if (resultat === 'adresse-refusee') {
      setEnFaute(['email']);
      champEmail.current?.focus();
    }
  };

  const faute = (champ: ChampEnFaute) => enFaute.includes(champ);
  const idErreur = (champ: ChampEnFaute) => `${id}-erreur-${champ}`;
  const decrit = (champ: ChampEnFaute) => (faute(champ) ? idErreur(champ) : undefined);

  return (
    <form
      className="v-formulaire-inscription"
      action={SITE.inscription.formulaireUrl}
      method="post"
      noValidate
      onSubmit={(evenement) => {
        evenement.preventDefault();
        void soumettre();
      }}
    >
      <div className="v-champ">
        <label className="v-libelle" htmlFor={`${id}-email`}>
          {TEXTES.email}
        </label>
        <input
          ref={champEmail}
          id={`${id}-email`}
          className="v-saisie"
          type="email"
          name={champs.email}
          autoComplete="email"
          spellCheck={false}
          value={email}
          onChange={(evenement) => setEmail(evenement.target.value)}
          aria-invalid={faute('email') || undefined}
          aria-describedby={decrit('email')}
        />
        {faute('email') && (
          <p className="v-erreur-champ" id={idErreur('email')}>
            {envoi === 'adresse-refusee' ? TEXTES.adresseRefusee : TEXTES.erreurs.email}
          </p>
        )}
      </div>

      <fieldset className="v-formulaire-inscription__listes" aria-describedby={decrit('listes')}>
        <legend className="v-libelle">{TEXTES.listes}</legend>
        {listes.map((liste, rang) => (
          <label className="v-choix" key={liste}>
            <input
              ref={rang === 0 ? premiereListe : undefined}
              type="checkbox"
              className="v-case"
              name={champs.listes}
              value={SITE.inscription.listes[liste]}
              checked={cochees.has(liste)}
              onChange={(evenement) => {
                const coche = evenement.target.checked;
                setCochees((actuelles) => new Set([...actuelles].filter((l) => l !== liste).concat(coche ? [liste] : [])));
              }}
            />
            <span>{TEXTES.libellesListes[liste]}</span>
          </label>
        ))}
        {faute('listes') && (
          <p className="v-erreur-champ" id={idErreur('listes')}>
            {TEXTES.erreurs.listes}
          </p>
        )}
      </fieldset>

      <div className="v-champ">
        <label className="v-choix v-formulaire-inscription__consentement">
          <input
            ref={caseConsentement}
            type="checkbox"
            className="v-case"
            name={champs.consentement}
            value="1"
            checked={consentement}
            onChange={(evenement) => setConsentement(evenement.target.checked)}
            aria-invalid={faute('consentement') || undefined}
            aria-describedby={decrit('consentement')}
          />
          <span>{TEXTES.consentement}</span>
        </label>
        {faute('consentement') && (
          <p className="v-erreur-champ" id={idErreur('consentement')}>
            {TEXTES.erreurs.consentement}
          </p>
        )}
      </div>

      {/* Champ piège du code Brevo : invisible, hors du parcours au clavier, laissé vide. */}
      <div className="v-formulaire-inscription__piege" aria-hidden="true">
        <input ref={piege} type="text" name={champs.piege} defaultValue="" tabIndex={-1} autoComplete="off" />
      </div>
      <input type="hidden" name={champs.langue} value="fr" />

      <div className="v-actions">
        <button type="submit" className="v-bouton v-bouton--secondaire" disabled={envoi === 'en-cours'}>
          {envoi === 'en-cours' ? TEXTES.envoi : TEXTES.bouton}
        </button>
      </div>
      {envoi === 'echec' && (
        <p className="v-erreur-champ" role="alert">
          {TEXTES.echec}
        </p>
      )}
      <p className="v-formulaire-inscription__information">
        {TEXTES.information(SITE.inscription.service)}{' '}
        <a href={`${PAGES_DU_SITE.confidentialite.chemin}#inscription`}>{INSCRIPTION.confidentialite}</a>
      </p>
    </form>
  );
}
