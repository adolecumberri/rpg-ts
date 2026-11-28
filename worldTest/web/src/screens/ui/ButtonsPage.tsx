import { Button } from '../../ui/buttons/Button';
import './ButtonsPage.css';

/** UI lab for the Button primitive. No pagination, no action bar. */
export function ButtonsPage() {
    return (
        <div className="buttons-page">
            <Button label="sm" height="sm" />
            <Button label="md" height="md" />
            <Button label="lg" height="lg" />
            <Button label="selected" height="md" selected />
            <Button label="danger" height="md" accent="danger" />
            <Button label="gold" height="md" accent="gold" />
            <Button label="disabled" height="md" disabled />
        </div>
    );
}
