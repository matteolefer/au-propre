/**
 * Bandeau proposé une fois par visite, après le premier rapport (l'état vit dans
 * Verificateur.tsx, rien n'est stocké dans le navigateur). Fixé en bas de
 * l'écran et non modal : il ne prend pas le focus et laisse le rapport lisible.
 * « Non merci » ou Échap le ferment. Une marge égale à sa hauteur est réservée
 * en bas de la page, pour qu'il ne cache jamais la fin du rapport.
 */
import { useEffect, useId, useRef } from 'react';
import { INSCRIPTION } from '../../content/interface.fr';

interface Proprietes {
  onOui: () => void;
  onNon: () => void;
}

export function PanneauRappel({ onOui, onNon }: Proprietes) {
  const id = useId();
  const panneau = useRef<HTMLElement>(null);

  useEffect(() => {
    const echap = (evenement: KeyboardEvent) => {
      if (evenement.key === 'Escape') onNon();
    };
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [onNon]);

  useEffect(() => {
    const element = panneau.current;
    if (!element) return;
    const reserver = () => {
      document.body.style.paddingBottom = `${element.offsetHeight}px`;
    };
    const observateur = new ResizeObserver(reserver);
    observateur.observe(element);
    reserver();
    return () => {
      observateur.disconnect();
      document.body.style.paddingBottom = '';
    };
  }, []);

  return (
    <section className="v-panneau-rappel" aria-labelledby={id} ref={panneau}>
      <div className="v-panneau-rappel__contenu">
        <p className="v-panneau-rappel__question" id={id}>
          {INSCRIPTION.panneau.question}
        </p>
        <div className="v-actions">
          <button type="button" className="v-bouton v-bouton--secondaire" onClick={onOui}>
            {INSCRIPTION.panneau.oui}
          </button>
          <button type="button" className="v-bouton v-bouton--secondaire" onClick={onNon}>
            {INSCRIPTION.panneau.non}
          </button>
        </div>
      </div>
    </section>
  );
}
