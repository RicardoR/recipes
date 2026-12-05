import {ErrorHandler, inject, Injectable, Injector} from '@angular/core';
import {MessagesService} from './shared/services/messages/messages.service';
import {AnalyticsService} from './shared/services/analytics/analytics.service';

@Injectable({
  providedIn: 'root',
})
export class AppErrorHandler implements ErrorHandler {
  private injector = inject(Injector);

  private messagesService: MessagesService = inject(MessagesService);

  handleError(error: unknown): void {
    const message = error instanceof Error
      ? error.message
      : String(error ?? 'Undefined client error');
    const errorMessage = message || 'Undefined client error';

    this.messagesService.showSnackBar(
      errorMessage
    );
    const analytics = this.injector.get(AnalyticsService, null);
    if (analytics) {
      analytics.sendToAnalytics(`client_error: ${errorMessage}`);
    }

    console.error(error);
  }
}
