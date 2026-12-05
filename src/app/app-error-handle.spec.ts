import {TestBed} from '@angular/core/testing';
import {vi} from 'vitest';

import {AnalyticsService} from './shared/services/analytics/analytics.service';
import {MessagesService} from './shared/services/messages/messages.service';
import {AppErrorHandler} from './app-error-handle';

describe('AppErrorHandler', () => {
  const messagesService = {
    showSnackBar: vi.fn(),
  };
  const analyticsService = {
    sendToAnalytics: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [
        AppErrorHandler,
        {provide: MessagesService, useValue: messagesService},
        {provide: AnalyticsService, useValue: analyticsService},
      ],
    });
  });

  it('shows the error and reports it to analytics', () => {
    const handler = TestBed.inject(AppErrorHandler);
    const error = new Error('test error');

    handler.handleError(error);

    expect(messagesService.showSnackBar).toHaveBeenCalledWith('test error');
    expect(analyticsService.sendToAnalytics).toHaveBeenCalledWith(
      'client_error: test error'
    );
  });

  it('shows rejected values that are not Error instances', () => {
    const handler = TestBed.inject(AppErrorHandler);

    handler.handleError('promise rejected');

    expect(messagesService.showSnackBar).toHaveBeenCalledWith('promise rejected');
    expect(analyticsService.sendToAnalytics).toHaveBeenCalledWith(
      'client_error: promise rejected'
    );
  });
});
