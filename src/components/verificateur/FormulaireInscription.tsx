/**
 * Formulaire d'inscription du rapport et du bandeau : un seul champ, l'adresse.
 * L'envoi vaut consentement : il inscrit à la liste de la période (champ caché),
 * plus les nouveautés si leur case, jamais cochée d'avance, l'est. Rien ne part
 * avant le clic (inscription/envoi.ts). Même balisage que la version de la page
 * des règles (InscriptionCompacte.astro).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { INSCRIPTION, type TextesInscription } from '../../content/interface.fr';
import { PAGES_DU_SITE, SITE } from '../../content/site';
import { adresseValide, envoyerInscription } from '../inscription/envoi';

const TEXTES = INSCRIPTION.formulaire;
const { champs, listes } = SITE.inscription;

interface Proprietes {
  /** Textes de la période : liste envoyée, case proposée, bouton, mention. */
  textes: TextesInscription;
  /** Vrai dès qu'un des formulaires de la page a été envoyé : la confirmation le remplace. */
  envoyee: boolean;
  onEnvoyee: () => void;
  /** Bandeau : libellé du champ masqué (la question en tient lieu), mise en page serrée. */
  compact?: boolean;
  /** Bandeau : « Non merci », puis « Fermer », à côté du bouton d'envoi et du même style. */
  secondaire?: { libelle: string; onClick: () => void } | undefined;
}

type Etat = 'pret' | 'adresse-invalide' | 'en-cours' | 'adresse-refusee' | 'echec';

export function FormulaireInscription({ textes, envoyee, onEnvoyee, compact = false, secondaire }: Proprietes) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [option, setOption] = useState(false);
  const [etat, setEtat] = useState<Etat>('pret');
  const champEmail = useRef<HTMLInputElement>(null);
  const piege = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);
  const envoyeIci = useRef(false);

  // Le bouton disparaît avec le formulaire : le focus passe à la confirmation qui le remplace.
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

  const soumettre = async () => {
    if (etat === 'en-cours') return;
    if (!adresseValide(email)) {
      setEtat('adresse-invalide');
      champEmail.current?.focus();
      return;
    }
    setEtat('en-cours');
    const resultat = await envoyerInscription({
      email,
      listes: [textes.liste, ...(textes.option && option ? [textes.option.liste] : [])],
      piege: piege.current?.value ?? '',
    });
    if (resultat === 'envoyee') {
      envoyeIci.current = true;
      onEnvoyee();
      return;
    }
    setEtat(resultat);
    if (resultat === 'adresse-refusee') champEmail.current?.focus();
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
        void soumettre();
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
            <button type="submit" className="v-bouton v-bouton--secondaire" disabled={etat === 'en-cours'}>
              {etat === 'en-cours' ? TEXTES.envoi : textes.bouton}
            </button>
            {boutonSecondaire}
          </div>
        </div>
      </div>

      <input type="hidden" name={champs.listes} value={listes[textes.liste]} />
      {textes.option && (
        <label className="v-choix v-formulaire-inscription__option">
          <input
            type="checkbox"
            className="v-case"
            name={champs.listes}
            value={listes[textes.option.liste]}
            checked={option}
            onChange={(evenement) => setOption(evenement.target.checked)}
          />
          <span>{textes.option.libelle}</span>
        </label>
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
        {textes.mention} <a href={`${PAGES_DU_SITE.confidentialite.chemin}#inscription`}>{INSCRIPTION.confidentialite}</a>
      </p>
    </form>
  );
}
