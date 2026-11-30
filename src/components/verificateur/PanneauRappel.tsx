/**
 * Bandeau proposé une fois par visite, avec le premier rapport (l'état vit dans
 * Verificateur.tsx, rien n'est stocké dans le navigateur) : la question et le
 * même formulaire que les encarts. Fixé en bas de l'écran et non modal : il ne
 * prend pas le focus et laisse le rapport lisible. « Non merci », bouton du même
 * style que les choix, ou Échap le ferment.
 *
 * Hauteur : au plus 40 % de la partie visible de l'écran, clavier ouvert compris
 * (visualViewport) ; au-delà, le bandeau défile. Il reste au-dessus du clavier,
 * et une marge égale à sa hauteur est réservée en bas de la page, pour qu'il ne
 * cache jamais la fin du rapport.
 */
import { useEffect, useId, useRef } from 'react';
import { INSCRIPTION, type TextesInscription } from '../../content/interface.fr';
import { FormulaireInscription } from './FormulaireInscription';

interface Proprietes {
  textes: TextesInscription;
  envoyee: boolean;
  onEnvoyee: () => void;
  onFermer: () => void;
}

export function PanneauRappel({ textes, envoyee, onEnvoyee, onFermer }: Proprietes) {
  const id = useId();
  const panneau = useRef<HTMLElement>(null);

  useEffect(() => {
    const echap = (evenement: KeyboardEvent) => {
      // Une adresse en cours de saisie n'est pas perdue par mégarde.
      const saisie = evenement.target instanceof HTMLInputElement && evenement.target.value !== '';
      if (evenement.key === 'Escape' && !saisie) onFermer();
    };
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [onFermer]);

  useEffect(() => {
    const element = panneau.current;
    if (!element) return;
    const reserver = () => {
      document.body.style.paddingBottom = `${element.offsetHeight}px`;
    };
    const observateur = new ResizeObserver(reserver);
    observateur.observe(element);
    reserver();

    // Pendant la saisie, le champ et la première ligne de choix restent visibles, même si le bandeau défile.
    const montrerLaSaisie = () => {
      const choix = element.querySelector<HTMLElement>('.v-formulaire-inscription__ligne .v-bouton');
      if (!choix || !element.contains(document.activeElement)) return;
      const bas = choix.getBoundingClientRect().bottom - element.getBoundingClientRect().top + element.scrollTop + 12;
      if (bas > element.scrollTop + element.clientHeight) element.scrollTop = bas - element.clientHeight;
    };
    // Partie visible de l'écran : elle rétrécit quand le clavier s'ouvre.
    const visible = window.visualViewport;
    const suivreLeClavier = () => {
      if (!visible) return;
      element.style.setProperty('--hauteur-visible', `${visible.height}px`);
      element.style.setProperty('--sous-le-clavier', `${Math.max(0, window.innerHeight - visible.height - visible.offsetTop)}px`);
      montrerLaSaisie();
    };
    suivreLeClavier();
    visible?.addEventListener('resize', suivreLeClavier);
    visible?.addEventListener('scroll', suivreLeClavier);
    element.addEventListener('focusin', montrerLaSaisie);
    return () => {
      observateur.disconnect();
      visible?.removeEventListener('resize', suivreLeClavier);
      visible?.removeEventListener('scroll', suivreLeClavier);
      element.removeEventListener('focusin', montrerLaSaisie);
      document.body.style.paddingBottom = '';
    };
  }, []);

  return (
    <section className="v-panneau-rappel" aria-labelledby={id} ref={panneau}>
      <div className="v-panneau-rappel__contenu">
        <p className="v-panneau-rappel__question" id={id}>
          {INSCRIPTION.panneau.question}
        </p>
        <FormulaireInscription
          textes={textes}
          envoyee={envoyee}
          onEnvoyee={onEnvoyee}
          compact
          secondaire={{ libelle: envoyee ? INSCRIPTION.panneau.fermer : INSCRIPTION.panneau.non, onClick: onFermer }}
        />
      </div>
    </section>
  );
}
