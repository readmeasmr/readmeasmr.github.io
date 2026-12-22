import '@hotwired/turbo-rails'
import { Application } from '@hotwired/stimulus'
import RoomController from 'controllers/room_controller'
import ReviewController from 'controllers/review_controller'

const application = Application.start()
application.register('room', RoomController)
application.register('review', ReviewController)
