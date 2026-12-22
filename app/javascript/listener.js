import { Application } from '@hotwired/stimulus'
import PlayerController from 'controllers/player_controller'

Application.start().register('player', PlayerController)
