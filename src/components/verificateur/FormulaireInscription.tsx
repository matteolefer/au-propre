/**
 * Formulaire d'inscription du rapport et du bandeau : un seul champ, l'adresse,
 * puis un bouton par choix (« Rappel et nouveautés », « Rappel seul »), de même
 * style. Le clic sur un choix vaut consentement à ses listes, et à elles seules :
 * rien n'est coché ni choisi d'avance. La touche Entrée dans le champ ne choisit
 * pas à la place de la personne : elle amène sur le premier choix (sauf s'il n'y
 * en a qu'un). Rien ne part avant le clic (inscription/envoi.ts). Même balisage
 * que la version de la page des règles (InscriptionCompacte.astro).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { INSCRIPTION, type ChoixInscription, type TextesInscription } from '../../content/interface.fr';
import { PAGES_DU_SITE, SITE } from '../../content/site';
import { adresseValide, envoyerInscription } from '../inscription/envoi';

const TEXTES = INSCRIPTION.formulaire;
const { champs } = SITE.inscription;

interface Proprietes {
  /** Textes de la période : choix proposés et mention. */
  textes: TextesInscription;
  /** Vrai dès qu'un des formulaires de la page a été envoyé : la confirmation le remplace. */
  envoyee: boolean;
  onEnvoyee: () => void;
  /** Bandeau : libellé du champ masqué (la question en tient lieu), mise en page serrée. */
  compact?: boolean;
  /** Bandeau : « Non merci », puis « Fermer », à côté des choix et du même style. */
  secondaire?: { libelle: string; onClick: () => void } | undefined;
}

type Etat = 'pret' | 'adresse-invalide' | 'en-cours' | 'adresse-refusee' | 'echec';

export function FormulaireInscription({ textes, envoyee, onEnvoyee, compact = false, secondaire }: Proprietes) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [etat, setEtat] = useState<Etat>('pret');
  const champEmail = useRef<HTMLInputElement>(null);
  const premierChoix = useRef<HTMLButtonElement>(null);
  const piege = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);
  const envoyeIci = useRef(false);

  // Les boutons disparaissent avec le formulaire : le focus passe à la confirmation qui le remplace.
  useEffect(() => {
    if (envoyee && envoyeIci.current) confirmation.current?.focus();
  }, [envoyee]);

  const boutonSecondaire = secondaire && (
    <button type="button" className="v-bouton v-bouton--secondaire" onClick={secondaire.onClick}>
      {secondaire.libelle}
    </button>
  );

  if (envoyee) {
    return (
      <div className="v-formulaire-inscription">
        <p className="v-formulaire-inscription__confirmation" role="status" tabIndex={-1} ref={confirmation}>
          {TEXTES.confirmation}
        </p>
        {boutonSecondaire && <div className="v-actions">{boutonSecondaire}</div>}
      </div>
    );
  }

  /** Vrai si l'adresse peut partir ; sinon, message sous le champ et focus dessus. */
  const controler = () => {
    if (adresseValide(email)) return true;
    setEtat('adresse-invalide');
    champEmail.current?.focus();
    return false;
  };

  const soumettre = async (choix: ChoixInscription) => {
    if (etat === 'en-cours' || !controler()) return;
    setEtat('en-cours');
    const resultat = await envoyerInscription({ email, listes: choix.listes, piege: piege.current?.value ?? '' });
    if (resultat === 'envoyee') {
      envoyeIci.current = true;
      onEnvoyee();
      return;
    }
    setEtat(resultat);
    if (resultat === 'adresse-refusee') champEmail.current?.focus();
  };

  // Entrée dans le champ : avec un seul choix, il est sans ambiguïté ; sinon, on amène sur les choix.
  const entree = () => {
    const [seul, ...autres] = textes.choix;
    if (seul && autres.length === 0) {
      void soumettre(seul);
      return;
    }
    if (controler()) {
      setEtat('pret');
      premierChoix.current?.focus();
    }
  };

  const erreurEmail =
    etat === 'adresse-invalide' ? TEXTES.erreurEmail : etat === 'adresse-refusee' ? TEXTES.adresseRefusee : null;

  return (
    <form
      className={`v-formulaire-inscription${compact ? ' v-formulaire-inscription--compact' : ''}`}
      action={SITE.inscription.formulaireUrl}
      method="post"
      noValidate
      onSubmit={(evenement) => {
        evenement.preventDefault();
        entree();
      }}
    >
      <div className="v-champ">
        <label className={compact ? 'v-visuellement-cache' : 'v-libelle'} htmlFor={`${id}-email`}>
          {TEXTES.email}
        </label>
        <div className="v-formulaire-inscription__ligne">
          <div className="v-formulaire-inscription__email">
            <input
              ref={champEmail}
              id={`${id}-email`}
              className="v-saisie"
              type="email"
              name={champs.email}
              autoComplete="email"
              spellCheck={false}
              placeholder={compact ? TEXTES.email : undefined}
              value={email}
              onChange={(evenement) => setEmail(evenement.target.value)}
              // Le champ piège compte comme un second champ : Entrée n'enverrait pas le formulaire de lui-même.
              onKeyDown={(evenement) => {
                if (evenement.key !== 'Enter') return;
                evenement.preventDefault();
                entree();
              }}
              aria-invalid={erreurEmail ? true : undefined}
              aria-describedby={erreurEmail ? `${id}-erreur` : undefined}
            />
            {erreurEmail && (
              <p className="v-erreur-champ" id={`${id}-erreur`}>
                {erreurEmail}
              </p>
            )}
          </div>
          <div className="v-actions">
            {textes.choix.map((choix, rang) => (
              <button
                key={choix.libelle}
                ref={rang === 0 ? premierChoix : undefined}
                type="button"
                className="v-bouton v-bouton--secondaire"
                disabled={etat === 'en-cours'}
                onClick={() => void soumettre(choix)}
              >
                {choix.libelle}
              </button>
            ))}
            {boutonSecondaire}
          </div>
        </div>
      </div>
      {etat === 'en-cours' && (
        <p className="v-formulaire-inscription__information" role="status">
          {TEXTES.envoi}
        </p>
      )}

      {/* Champ piège du code Brevo : invisible, hors du parcours au clavier, laissé vide. */}
      <div className="v-formulaire-inscription__piege" aria-hidden="true">
        <input ref={piege} type="text" name={champs.piege} defaultValue="" tabIndex={-1} autoComplete="off" />
      </div>
      <input type="hidden" name={champs.langue} value="fr" />

      {etat === 'echec' && (
        <p className="v-erreur-champ" role="alert">
          {TEXTES.echec}
        </p>
      )}
      <p className="v-formulaire-inscription__information">
        {compact ? textes.mentionCourte : textes.mention} <a href={`${PAGES_DU_SITE.confidentialite.chemin}#inscription`}>{INSCRIPTION.confidentialite}</a>
      </p>
    </form>
  );
}
